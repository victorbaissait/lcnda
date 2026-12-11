/* LCNDA — 🔎 Enquête photo : les calculs des « 20 aides de plus » (assets/js/heritage-enquete-photo-plus9.js), sans page et sans Internet.
 * window.LCNDA_EP_CORE9 (aussi require() dans Node : tests/test-enquete-photo-plus9.js). S'appuie sur app-enquete-photo-core.js (le Soleil).
 *  🪙 COINS (pièces et billets : un « pas avant » par type) · 📅 weekdayOf, calendarYears (calendrier au mur → années possibles) ·
 *  🔌 WIRES (fils électriques, téléphone : fourchettes nationales) + wireHints (ce que l'app sait déjà de la commune) ·
 *  🔁 flipH (remettre à l'endroit, une copie) · 💒 WEDDING_SLOTS (places habituelles d'une photo de noce) ·
 *  🐕 ANIMALS, animalWindow (le même animal : photos proches) · 🔀 orderSuggest, orderIssues (ordre d'après les indices communs) ·
 *  📐 PRINT_FORMATS, printFormat (tirage mesuré en cm → format de l'époque) · 🎞 EDGE_SYMBOLS, edgeYears, EDGE_TEXTS (codes au bord du film) ·
 *  🖼 BORDERS (bords du tirage → décennies) · 🎨 autoLevels (raviver les couleurs, une copie) · ⚠ impossibles (pas encore né, déjà mort) ·
 *  🧭 latFromShadow (ombre + date → latitude) · 🛩 ignUrl (IGN « Remonter le temps ») · 💥 FLASH (lumière → époque) ·
 *  💍 ringWindow (alliance → avant / après le mariage) · 👶 babyMatches (bébé, grossesse → naissances proches) · 🏠 parseAddress, sameAddress.
 * Aucun nom, aucune donnée de la famille : seulement des nombres et des faits généraux, chacun avec sa page ↗.
 */
(function (root, factory) {
    const core = typeof module === 'object' && module.exports ? require('./app-enquete-photo-core.js') : (root && root.LCNDA_EP_CORE);
    const api = factory(() => core || (root && root.LCNDA_EP_CORE));
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_EP_CORE9 = api;
})(typeof window !== 'undefined' ? window : null, function (C) {
    'use strict';
    const W = p => `https://fr.wikipedia.org/wiki/${p}`;
    const num = v => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

    /* ═════════ 🪙 pièces et billets ═════════ */
    const COINS = [
        {k: 'assignat', n: 'Assignat (billet de la Révolution)', from: 1789, to: 1797, url: W('Assignat')},
        {k: 'germinal', n: 'Pièce du franc germinal (or, argent)', from: 1803, url: W('Franc_germinal')},
        {k: 'semeuse', n: 'Pièce « Semeuse » (femme qui sème)', from: 1897, url: W('La_Semeuse')},
        {k: 'necessite', n: 'Monnaie de nécessité (« Bon pour », chambre de commerce)', from: 1914, url: W('Monnaie_de_nécessité')},
        {k: 'nf', n: 'Nouveau franc (« NF » sur le billet)', from: 1960, url: W('Nouveau_franc')},
        {k: 'euro', n: 'Pièces ou billets en euros', from: 2002, url: W('Euro')}];

    /* ═════════ 📅 un calendrier au mur ═════════ */
    /** jour de la semaine (0 = lundi … 6 = dimanche), calendrier grégorien */
    function weekdayOf(y, m, d) { return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; }
    const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    /** les années où ce mois commence ce jour-là (et a ce nombre de jours, si on le voit) */
    function calendarYears(month, firstDow, from, to, {days = null} = {}) {
        const out = []; const a = Math.max(1583, Number(from) || 1583), b = Math.min(2100, Number(to) || 2100);
        if (!(month >= 1 && month <= 12) || !(firstDow >= 0 && firstDow <= 6) || a > b) return out;
        for (let y = a; y <= b; y++) {
            if (weekdayOf(y, month, 1) !== firstDow) continue;
            if (days && month === 2 && (days === 29) !== leap(y)) continue;
            out.push(y);
        }
        return out;
    }

    /* ═════════ 🔌 fils électriques, téléphone ═════════ */
    const WIRES = {
        elec: {n: 'Fils ou poteaux électriques', from: 1880, rural: 1920, url: W('Électrification'), re: /electri|eclairage electrique|courant electrique|lumiere electrique/},
        tel: {n: 'Fils ou poteaux du téléphone', from: 1879, rural: 1900, url: W('Téléphone'), re: /telephon/}};
    /** ce que l'app sait de la commune : les événements (histoire locale, Le monde autour) qui parlent d'électricité / de téléphone */
    function wireHints(events, kind) {
        const w = WIRES[kind]; if (!w) return [];
        return (events || []).filter(e => w.re.test(fold(`${e.title} ${e.desc || ''}`))).map(e => ({title: e.title, from: num(e.from), url: e.url || '', scope: e.scope || ''})).sort((x, y) => (x.from ?? 9999) - (y.from ?? 9999));
    }

    /* ═════════ 🔁 remettre à l'endroit (une copie) ═════════ */
    function flipH(px, w, h) {
        const out = new Uint8ClampedArray(px.length);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = (y * w + (w - 1 - x)) * 4; out[j] = px[i]; out[j + 1] = px[i + 1]; out[j + 2] = px[i + 2]; out[j + 3] = px[i + 3]; }
        return out;
    }
    const MIRROR_PROCESSES = [
        {k: 'daguerreotype', n: 'Daguerréotype (image en miroir)', from: 1839, to: 1860, url: W('Daguerréotype')},
        {k: 'ferrotype', n: 'Ferrotype (image en miroir)', from: 1856, url: W('Ferrotype')},
        {k: 'ambrotype', n: 'Ambrotype (image en miroir)', from: 1851, url: W('Ambrotype')}];

    /* ═════════ 💒 les places habituelles d'une photo de noce ═════════ */
    // x, y : en % du schéma ; r : le rang (0 = devant)
    const WEDDING_SLOTS = [
        {k: 'mariee', n: 'La mariée', x: 44, y: 62, hint: 'Au centre, robe claire, voile ou bouquet'},
        {k: 'marie', n: 'Le marié', x: 56, y: 62, hint: 'Au centre, à côté de la mariée'},
        {k: 'parents_mariee', n: 'Les parents de la mariée', x: 28, y: 62, hint: 'Souvent du côté de la mariée, au premier rang'},
        {k: 'parents_marie', n: 'Les parents du marié', x: 72, y: 62, hint: 'Souvent du côté du marié, au premier rang'},
        {k: 'temoins', n: 'Les témoins', x: 50, y: 36, hint: 'Juste derrière ou à côté des mariés'},
        {k: 'grands_parents', n: 'Les grands-parents', x: 14, y: 62, hint: 'Assis au premier rang, aux places d’honneur'},
        {k: 'freres_soeurs', n: 'Frères, sœurs, cousins', x: 50, y: 14, hint: 'Debout aux rangs du fond'},
        {k: 'enfants', n: 'Les enfants (garçons et filles d’honneur)', x: 50, y: 86, hint: 'Devant, assis par terre ou debout'}];

    /* ═════════ 🐕 le même animal sur plusieurs photos ═════════ */
    const ANIMALS = [
        {k: 'chien', n: 'Chien', life: 13, url: W('Chien')}, {k: 'chat', n: 'Chat', life: 15, url: W('Chat')},
        {k: 'cheval', n: 'Cheval', life: 25, url: W('Cheval')}, {k: 'ane', n: 'Âne', life: 30, url: W('Âne')},
        {k: 'vache', n: 'Vache', life: 15, url: W('Vache')}, {k: 'chevre', n: 'Chèvre', life: 15, url: W('Chèvre')}];
    /** les photos du même animal : au plus `life` ans d'écart ; une photo datée donne la fenêtre des autres */
    function animalWindow(life, windows) {
        const L = Number(life) || 0; const ws = (windows || []).filter(w => w && (num(w.from) != null || num(w.to) != null));
        if (!L) return null;
        if (!ws.length) return {gap: L, from: null, to: null};
        const from = Math.max(...ws.map(w => num(w.from) ?? num(w.to))), to = Math.min(...ws.map(w => num(w.to) ?? num(w.from)));
        return {gap: L, from: Math.round(to - L), to: Math.round(from + L), conflict: from - to > L};
    }

    /* ═════════ 🔀 remettre dans l'ordre d'après les indices communs ═════════ */
    /** contraintes « a avant b » (+ celles des fenêtres de dates qui ne se chevauchent pas) */
    function allConstraints(ids, cons, windows = {}) {
        const S = new Set((ids || []).map(String)), out = (cons || []).filter(c => S.has(String(c.a)) && S.has(String(c.b)) && String(c.a) !== String(c.b)).map(c => ({a: String(c.a), b: String(c.b), why: c.why || '', auto: false}));
        const list = [...S];
        for (const a of list) for (const b of list) { if (a === b) continue; const wa = windows[a] || {}, wb = windows[b] || {};
            if (num(wa.to) != null && num(wb.from) != null && Number(wa.to) < Number(wb.from)) out.push({a, b, why: 'date', auto: true}); }
        return out;
    }
    /** un ordre qui respecte toutes les contraintes (Kahn ; à égalité, l'ordre actuel) → {order, cycle: [ids pris dans une boucle]} */
    function orderSuggest(ids, cons, windows = {}) {
        const list = (ids || []).map(String), all = allConstraints(list, cons, windows), indeg = new Map(list.map(i => [i, 0])), next = new Map(list.map(i => [i, []]));
        all.forEach(c => { next.get(c.a).push(c.b); indeg.set(c.b, indeg.get(c.b) + 1); });
        const order = [], ready = list.filter(i => !indeg.get(i));
        while (ready.length) { ready.sort((x, y) => list.indexOf(x) - list.indexOf(y)); const i = ready.shift(); order.push(i); next.get(i).forEach(j => { indeg.set(j, indeg.get(j) - 1); if (!indeg.get(j)) ready.push(j); }); }
        const cycle = list.filter(i => !order.includes(i));
        return {order: [...order, ...cycle], cycle};
    }
    /** ce qui ne va pas dans un ordre : chaque contrainte violée */
    function orderIssues(order, cons, windows = {}) {
        const o = (order || []).map(String), pos = new Map(o.map((x, i) => [x, i]));
        return allConstraints(o, cons, windows).filter(c => pos.get(c.a) > pos.get(c.b));
    }

    /* ═════════ 📐 le tirage mesuré → format de l'époque ═════════ */
    const PRINT_FORMATS = [
        {k: 'cdv', n: 'Carte de visite', w: 6.3, h: 10.4, from: 1854, to: 1920, url: W('Carte_de_visite_(photographie)')},
        {k: 'cabinet', n: 'Carte cabinet (carte album)', w: 10.8, h: 16.5, from: 1866, to: 1925, url: 'https://en.wikipedia.org/wiki/Cabinet_card'},
        {k: 'postale', n: 'Carte postale', w: 9, h: 14, from: 1878, url: W('Carte_postale')},
        {k: 'p912', n: 'Plaque 9 × 12 (tirage contact)', w: 9, h: 12, from: 1880, url: W('Plaque_photographique')},
        {k: 'p1318', n: 'Plaque 13 × 18 (tirage contact)', w: 13, h: 18, from: 1880, url: W('Plaque_photographique')},
        {k: 'f6x6', n: 'Contact 6 × 6 (film en rouleau)', w: 6, h: 6, from: 1901, url: W('Format_120')},
        {k: 'f6x9', n: 'Contact 6 × 9 (film en rouleau)', w: 6, h: 9, from: 1901, url: W('Format_120')},
        {k: 'p10x15', n: 'Tirage 10 × 15 (24 × 36 agrandi)', w: 10, h: 15, from: 1934, url: W('Format_135')}];
    /** les formats proches de la mesure (cm, dans n'importe quel sens) → [{…format, gap}] du plus proche au plus loin, à tol cm près */
    function printFormat(w, h, tol = 0.7) {
        const a = Math.min(Number(w), Number(h)), b = Math.max(Number(w), Number(h)); if (!(a > 0 && b > 0)) return [];
        return PRINT_FORMATS.map(f => ({...f, gap: Math.round(Math.max(Math.abs(f.w - a), Math.abs(f.h - b)) * 10) / 10})).filter(f => f.gap <= tol).sort((x, y) => x.gap - y.gap);
    }

    /* ═════════ 🎞 codes imprimés au bord du film ═════════ */
    // le symbole de date revient tous les 20 ans ; l'année de référence se lit sur le tableau du fabricant (lien ↗ de l'aide)
    const EDGE_SYMBOLS = ['■', '●', '▲', '✚', '■●', '■▲', '●▲', '▲■', '●■', '▲●'];
    const EDGE_CYCLE = 20;
    /** les années possibles pour un symbole : refYear + k × cycle, dans [from, to] (film souple : pas avant 1889) */
    function edgeYears(refYear, from = 1889, to = 2010, cycle = EDGE_CYCLE) {
        const r = Number(refYear); if (!Number.isInteger(r)) return [];
        const a = Math.max(1889, Number(from) || 1889), b = Number(to) || 2010, out = [];
        let y = r - Math.ceil((r - a) / cycle) * cycle; while (y < a) y += cycle;
        for (; y <= b; y += cycle) out.push(y);
        return out;
    }
    const EDGE_TEXTS = [
        {k: 'nitrate', n: 'Mention NITRATE au bord du film', to: 1955, url: W('Nitrate_de_cellulose')},
        {k: 'safety', n: 'Mention SAFETY (film de sécurité, acétate)', url: W('Acétate_de_cellulose')},
        {k: 'dx', n: 'Code-barres DX au bord du film', from: 1983, url: W('Format_135')}];

    /* ═════════ 🖼 les bords du tirage ═════════ */
    const BORDERS = [
        {k: 'carton', n: 'Collé sur un carton épais (nom du studio)', to: 1925, url: W('Carte_de_visite_(photographie)')},
        {k: 'crantes', n: 'Bords crantés (dentelés)', from: 1930, to: 1970, url: W('Tirage_photographique')},
        {k: 'marge', n: 'Marge blanche lisse autour de l’image', from: 1920, to: 1980, url: W('Tirage_photographique')},
        {k: 'arrondis', n: 'Coins arrondis sur un tirage souple', from: 1950, to: 1980, url: W('Tirage_photographique')},
        {k: 'sansmarge', n: 'Sans marge (image jusqu’au bord)', from: 1970, url: W('Tirage_photographique')}];
    /** plusieurs bords cochés → la fenêtre commune {from, to, conflict} */
    function bordersWindow(keys) {
        const L = BORDERS.filter(b => (keys || []).includes(b.k)); if (!L.length) return null;
        const from = Math.max(...L.map(b => b.from ?? -Infinity)), to = Math.min(...L.map(b => b.to ?? Infinity));
        return {from: Number.isFinite(from) ? from : null, to: Number.isFinite(to) ? to : null, conflict: Number.isFinite(from) && Number.isFinite(to) && from > to};
    }

    /* ═════════ 🎨 raviver les couleurs passées (une copie) ═════════ */
    /** chaque canal étiré entre ses centiles clip et 1 − clip, puis la saturation poussée (sat) ; px n'est pas touché */
    function autoLevels(px, {clip = 0.01, sat = 1.25} = {}) {
        const n = px.length / 4, lo = [0, 0, 0], hi = [255, 255, 255];
        for (let c = 0; c < 3; c++) {
            const hist = new Uint32Array(256); for (let i = c; i < px.length; i += 4) hist[px[i]]++;
            let acc = 0, k = 0; const cut = n * clip; while (k < 255 && acc + hist[k] <= cut) acc += hist[k++]; lo[c] = k;
            acc = 0; k = 255; while (k > 0 && acc + hist[k] <= cut) acc += hist[k--]; hi[c] = Math.max(k, lo[c] + 1);
        }
        const out = new Uint8ClampedArray(px.length);
        for (let i = 0; i < px.length; i += 4) {
            const v = [0, 1, 2].map(c => (px[i + c] - lo[c]) * 255 / (hi[c] - lo[c])), g = 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2];
            for (let c = 0; c < 3; c++) out[i + c] = g + (v[c] - g) * sat;
            out[i + 3] = px[i + 3];
        }
        return {px: out, lo, hi};
    }

    /* ═════════ ⚠ une personne pas encore née, ou déjà morte, à la date supposée ═════════ */
    function impossibles(people, from, to) {
        const a = num(from), b = num(to) ?? a, out = []; if (a == null && b == null) return out;
        (people || []).forEach(p => { const bi = num(p.birth), de = num(p.death);
            if (bi != null && b != null && bi > b) out.push({id: p.id, name: p.name, k: 'unborn', y: bi});
            else if (de != null && a != null && de < a) out.push({id: p.id, name: p.name, k: 'dead', y: de}); });
        return out;
    }

    /* ═════════ 🧭 l'ombre à l'envers : la latitude ═════════ */
    /** hauteur du soleil h (°) un jour connu → {band: [min, max] (le soleil monte au moins à h à midi), noon: [nord, sud] (si c'était midi), exact: [lat…] (à l'heure du soleil t)} */
    function latFromShadow(h, month, day, t = null) {
        const H = Number(h); if (!(H > 0 && H < 90) || !(month >= 1 && month <= 12)) return null;
        const dec = C().declination(C().doy(month, Number(day) || 15)), z = 90 - H, r = x => Math.round(x * 10) / 10;
        const out = {dec: r(dec), band: [r(Math.max(-90, dec - z)), r(Math.min(90, dec + z))], noon: [dec + z <= 90 ? r(dec + z) : null, dec - z >= -90 ? r(dec - z) : null], exact: []};
        if (num(t) != null) { let prev = null;
            for (let lat = -89; lat <= 89.0001; lat += 0.05) { const d = C().sunAlt(lat, dec, Number(t)) - H; if (prev && Math.sign(d) !== Math.sign(prev.d)) out.exact.push(r(lat - 0.025)); prev = {d}; } }
        return out;
    }

    /* ═════════ 🛩 photos aériennes anciennes (IGN « Remonter le temps ») ═════════ */
    function ignUrl(lat, lon, z = 16) {
        const a = Number(lat), b = Number(lon); if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return '';
        return `https://remonterletemps.ign.fr/comparer?lon=${b.toFixed(5)}&lat=${a.toFixed(5)}&z=${z}&layer1=ORTHOIMAGERY.ORTHOPHOTOS.1950-1965&layer2=ORTHOIMAGERY.ORTHOPHOTOS&mode=vSlider`;
    }

    /* ═════════ 💥 flash ou lumière du jour ═════════ */
    const FLASH = [
        {k: 'jour', n: 'Lumière du jour (dehors, ou près d’une fenêtre)', url: W('Photographie')},
        {k: 'pose', n: 'Pose longue à l’intérieur (gens figés, un peu flous)', to: 1900, url: W('Temps_de_pose')},
        {k: 'magnesium', n: 'Éclair au magnésium (ombre dure sur le mur, visages blanchis)', from: 1887, url: W('Flash_(photographie)')},
        {k: 'ampoule', n: 'Ampoule flash (lumière vive, ombre nette)', from: 1929, url: W('Flash_(photographie)')},
        {k: 'electronique', n: 'Petit flash électronique (yeux rouges, fond noir)', from: 1960, url: W('Flash_(photographie)')}];

    /* ═════════ 💍 bague ou alliance ═════════ */
    /** alliance visible → pas avant le mariage ; pas d'alliance → sans doute avant (Supposé) */
    function ringWindow(marriageYear, ring) {
        const y = num(marriageYear); if (y == null) return null;
        return ring ? {from: y, to: null} : {from: null, to: y};
    }

    /* ═════════ 👶 bébé ou grossesse → naissances proches ═════════ */
    /** children : [{name, year}] ; mode 'bebe' (0 à 2 ans) ou 'grossesse' (l'année d'avant ou l'année même) → [{…, from, to, inWin}] */
    function babyMatches(children, mode, from, to) {
        const a = num(from), b = num(to) ?? a;
        return (children || []).filter(c => num(c.year) != null).map(c => {
            const y = Number(c.year), w = mode === 'grossesse' ? {from: y - 1, to: y} : {from: y, to: y + 2};
            return {...c, ...w, inWin: a == null || (w.to >= a && w.from <= b)};
        }).sort((x, y) => (y.inWin - x.inWin) || (x.year - y.year));
    }

    /* ═════════ 🏠 un numéro de maison lu ═════════ */
    /** « 12 bis, rue des Lilas » → {num: '12', street: 'rue des lilas', key: 'lilas'} */
    function parseAddress(s) {
        const t = String(s || '').trim(), m = t.match(/^(\d{1,4})\s*(bis|ter|quater|[a-d])?\b[\s,]*(.*)$/i);
        const n = m ? m[1] + (m[2] ? ' ' + m[2].toLowerCase() : '') : '', street = fold(m ? m[3] : t);
        const key = street.split(' ').filter(w => w.length > 2 && !['rue', 'avenue', 'boulevard', 'place', 'chemin', 'route', 'impasse', 'quai', 'allee', 'des', 'les', 'del', 'aux', 'sur', 'faubourg', 'grande'].includes(w)).join(' ');
        return {num: n, street, key};
    }
    /** deux adresses : même numéro et même rue (mots clés de la rue) */
    function sameAddress(a, b) {
        const x = typeof a === 'string' ? parseAddress(a) : a, y = typeof b === 'string' ? parseAddress(b) : b;
        if (!x.num || x.num.split(' ')[0] !== y.num.split(' ')[0]) return false;
        return !x.key || !y.key ? false : y.key.includes(x.key) || x.key.includes(y.key);
    }

    return {COINS, weekdayOf, calendarYears, WIRES, wireHints, flipH, MIRROR_PROCESSES, WEDDING_SLOTS, ANIMALS, animalWindow, allConstraints, orderSuggest, orderIssues,
        PRINT_FORMATS, printFormat, EDGE_SYMBOLS, EDGE_CYCLE, edgeYears, EDGE_TEXTS, BORDERS, bordersWindow, autoLevels, impossibles, latFromShadow, ignUrl, FLASH,
        ringWindow, babyMatches, parseAddress, sameAddress, fold};
});
