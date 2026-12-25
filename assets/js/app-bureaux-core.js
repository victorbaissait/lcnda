/* LCNDA — 🏛 « Quel bureau pour quelle commune ? » : les calculs, sans écran (window.LCNDA_BUREAUX_CORE ; aussi require() dans Node).
 *  - trouver le bureau d’une commune, une année : plusieurs bureaux selon les années, sans jamais en choisir un au hasard ;
 *  - lire, dans la liste officielle des inventaires d’archives (app-inventaires-core.js), les bureaux QU’ELLE NOMME : seulement ce qui
 *    est écrit dans un titre, et seulement si le nom est celui d’une commune. L’app propose, un clic confirme ;
 *  - ranger des ancêtres par bureau ; lire et écrire le fichier d’un tableur.
 * Données : {offices: [{id, kind, name, alias, dep, ins, lat, lon, y1, y2, cote, service, address, url, note, color}],
 *            communes: [{id, kind, bureau_id, commune, ins, dep, lat, lon, y1, y2, source}]} (lib/bureaux.php : bur_list).
 * Essai : tests/test-bureaux.js */
(function (root, factory) {
    const M = factory();
    if (typeof module === 'object' && module.exports) module.exports = M;
    if (typeof window !== 'undefined') window.LCNDA_BUREAUX_CORE = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /* ═════════ les quatre sortes ═════════
     * inv : la sorte dans la liste officielle ; y : les années où ses registres servent d’ordinaire ; serie : sa série habituelle ;
     * how : comment on trouve le bon, avec sa source (law, url) */
    const KINDS = {
        enr: {ico: '🧾', name: SENS('Enregistrement', 'registration'), one: 'Bureau de l’enregistrement', inv: 'enr', y: [1791, 1960], serie: '3 Q',
            how: 'Avant 1901, une succession se déclarait au bureau de l’endroit où se trouvaient les biens ; les meubles, là où ils étaient.', puis: 'Depuis 1901, tout se déclare au bureau du domicile.', law: 'loi du 22 frimaire an VII, articles 24 et 27', url: 'https://archive.org/details/collectioncompl07unkngoog', gives: 'tables des décès et des successions, déclarations, actes enregistrés'},
        jp: {ico: '⚖️', name: 'Justice de paix', one: 'Justice de paix', inv: 'jp', y: [1790, 1958], serie: '4 U',
            how: 'Une justice de paix par canton. Pour des scellés ou un conseil de famille : celle du domicile.', law: 'Série U des archives départementales', url: 'https://fr.wikipedia.org/wiki/S%C3%A9rie_U_des_archives_d%C3%A9partementales', gives: 'scellés, conseils de famille, tutelles, actes de notoriété'},
        hyp: {ico: '🏦', name: 'Hypothèques', one: 'Bureau des hypothèques', inv: 'hyp', y: [1799, 1955], serie: '4 Q',
            how: 'Un bureau par arrondissement, dans la ville du tribunal.', law: 'loi du 21 ventôse an VII, article 2', url: 'https://archive.org/details/collectioncompl07unkngoog', gives: 'ventes de terres et de maisons, prêts garantis'},
        rec: {ico: '🎖️', name: 'Recrutement', one: 'Bureau de recrutement', inv: 'mil', y: [1867, 1941], serie: '1 R',
            how: 'Celui de l’endroit où il habitait à 20 ans.', law: 'Archives nationales, « Ce que vous trouverez »', url: 'https://www.archives-nationales.culture.gouv.fr/ce-que-vous-trouverez-aux-archives-nationales', gives: 'registres matricules, classe par classe'},
    };
    const ORDER = ['enr', 'jp', 'hyp', 'rec'];
    const SOURCES = {moi: 'écrit à la main', liste: 'liste officielle', voisine: 'recopié d’une voisine', fichier: 'fichier importé', fisc: 'lu dans une ligne du fisc'};

    /* ═════════ petites mains ═════════ */
    const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/æ/g, 'ae');
    const fold = s => plain(s).toLowerCase().replace(/[’'`´]/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\b(st|ste)\b/g, m => (m === 'st' ? 'saint' : 'sainte')).trim();
    /** « Villeneuve, Corrèze », « Villeneuve (19) » → « villeneuve » */
    const bare = s => fold(String(s ?? '').split(/[,(]/)[0]);
    const year = v => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 1500 && n <= 2100 ? n : 0; };
    const okIns = s => /^\d[\dAB]\d{3}$/.test(String(s || ''));
    const depOf = ins => (okIns(ins) ? (ins.startsWith('97') ? ins.slice(0, 3) : ins.slice(0, 2)) : '');
    const kmOf = (a, b, c, d) => { if ([a, b, c, d].some(v => v == null || v === '' || !Number.isFinite(Number(v)))) return null; const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(x))); };
    const nameOf = o => String(o?.alias || o?.name || '').trim();

    /* ═════════ le bureau d’une commune, une année ═════════ */
    const placeOf = p => ({name: String(p?.name ?? p?.commune ?? '').trim(), ins: okIns(p?.ins || p?.insee) ? String(p.ins || p.insee) : '', dep: String(p?.dep || depOf(p?.ins || p?.insee) || '').toUpperCase(), lat: p?.lat ?? null, lon: p?.lon ?? null});
    /** la même commune ? par le code INSEE ; sinon par le nom, dans le même département (ou quand l’un des deux n’en a pas) */
    function sameTown(a, b) {
        if (a.ins && b.ins) return a.ins === b.ins;
        if (!bare(a.name) || bare(a.name) !== bare(b.name)) return false;
        return !a.dep || !b.dep || a.dep === b.dep;
    }
    /** pour chercher vite dans des milliers de communes */
    function index(D) {
        const offices = new Map((D?.offices || []).map(o => [Number(o.id), o])), by = new Map();
        const put = (k, l) => { const a = by.get(k); if (a) a.push(l); else by.set(k, [l]); };
        for (const l of D?.communes || []) { const o = offices.get(Number(l.bureau_id)); if (!o) continue; const p = placeOf(l), x = {link: l, office: o, place: p}; if (p.ins) put(`${l.kind}|i${p.ins}`, x); put(`${l.kind}|n${bare(p.name)}`, x); }
        return {offices, by, D: D || {offices: [], communes: []}};
    }
    /** les années vraiment couvertes : celles de la commune, sinon celles du bureau (0 : pas écrit) */
    const spanOf = x => [year(x.link.y1) || year(x.office.y1), year(x.link.y2) || year(x.office.y2)];
    const covers = (x, y) => { const [a, b] = spanOf(x); return !y || ((!a || y >= a) && (!b || y <= b)); };
    /** toutes les lignes d’une commune pour une sorte, de la plus ancienne à la plus récente */
    function linksOf(ix, kind, place) {
        const p = placeOf(place), out = [], seen = new Set();
        for (const k of [p.ins ? `${kind}|i${p.ins}` : '', bare(p.name) ? `${kind}|n${bare(p.name)}` : '']) for (const x of (k && ix.by.get(k)) || []) { if (seen.has(x.link.id) || !sameTown(x.place, p)) continue; seen.add(x.link.id); out.push(x); }
        return out.sort((a, b) => (spanOf(a)[0] || 0) - (spanOf(b)[0] || 0) || (spanOf(a)[1] || 9999) - (spanOf(b)[1] || 9999) || nameOf(a.office).localeCompare(nameOf(b.office), 'fr'));
    }
    /** state : ok (un seul) · many (plusieurs vont : à toi de voir) · other (écrit, mais pour d’autres années) · none */
    function find(ix, kind, place, y = 0) {
        const all = linksOf(ix, kind, place), yy = year(y), list = all.filter(x => covers(x, yy));
        // la même ligne deux fois (le même bureau) ne fait pas deux réponses
        const uniq = l => { const s = new Set(); return l.filter(x => !s.has(Number(x.office.id)) && s.add(Number(x.office.id))); };
        const hit = uniq(list);
        if (hit.length === 1) return {state: 'ok', list: hit, all, year: yy, cut: uniq(all).length > 1};
        if (hit.length > 1) return {state: 'many', list: hit, all, year: yy, cut: true};
        return {state: all.length ? 'other' : 'none', list: [], all, year: yy, cut: false};
    }

    /* ═════════ lire un nom de bureau dans un titre de la liste officielle ═════════ */
    const DE = '(?:de\\s+la\\s+ville\\s+de\\s+|de\\s+|du\\s+|des\\s+|d\\s*[\'’]\\s*|a\\s+)?';
    const ENRW = '(?:l\\s*[\'’]\\s*)?enregistrement';
    // (les titres sont comparés sans accents : positions identiques, plain() garde la longueur sauf œ/æ)
    const RX = {
        enr: [new RegExp(`\\bbureaux?\\s+(?:de\\s+|d\\s*['’]\\s*|du\\s+)?(?:${ENRW}|controle(?:\\s+des\\s+actes)?)(?:(?:\\s+(?:et|puis)\\s+|\\s*,\\s*)(?:des?\\s+|du\\s+|de\\s+l\\s*['’]\\s*|d\\s*['’]\\s*)?(?:domaines?|timbre|enregistrement|insinuation|controle(?:\\s+des\\s+actes)?|centieme\\s+denier|successions?))*\\s*[,:–-]?\\s*(?:bureaux?\\s+)?`, 'gi'),
            new RegExp('\\b(?:enregistrement|controle\\s+des\\s+actes)(?:\\s+et\\s+(?:des\\s+)?domaines?)?\\s*[,:.(–-]*\\s*(?:du\\s+|des\\s+)?bureaux?\\s+', 'gi'),
            /^(?:\d*\s*q?\s*\d*\s*[-–:.]?\s*)?(?:centre\s+des\s+impots\s+[^,]+,\s*)?bureaux?\s+(?=(?:de\s+|du\s+|des\s+|d\s*['’]).*\b(?:enregistrement|controle\s+des\s+actes)\b)/gi],
        hyp: [/\b(?:conservations?|bureaux?)\s+(?:des\s+)?hypotheques\s*[,:.–-]?\s*(?:bureaux?\s+)?/gi, /\bhypotheques\s*[.,:(–-]?\s*(?:(?:bureaux?|conservations?)\s+)?/gi, /^(?:\d*\s*q\s*\d*\s*[-–:.]?\s*)?conservations?\s+(?=de\s|du\s|des\s|d\s*['’])/gi],
        jp: [/\bjustices?\s+de\s+paix\s*(?:et\s+(?:tribun(?:al|aux)\s+)?(?:de\s+)?(?:simple\s+)?police\s*)?(?:(?:du|des)\s+cantons?\s+)?[,:.–-]?\s*(?:cantons?\s+)?/gi, /\btribunal\s+cantonal\s+/gi],
        rec: [/\bbureaux?\s+(?:de\s+|du\s+)?recrutement(?:\s+militaire)?\s*[,:–-]?\s*/gi, /\brecrutement\s+(?=de\s|du\s|d\s*['’])/gi],
    };
    const STOP = /^(?:l\s*['’]\s*|la\s+|le\s+|les\s+)?(?:arrondissements?|departements?|circonscriptions?|cantons?|provinces?|villes?|subdivisions?|regions?|communes?|bureaux?|districts?|tribunal|tribunaux|direction|service|etat|france|domaines?|timbre|successions?)\b(?!-)/i;
    /** « 1790-1952 », « an XI-1961 » → [début, fin] ; l’an N commence en 1791 + N */
    const ROMAN = {I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12, XIII: 13, XIV: 14};
    function yearsIn(t) {
        const l = String(t || '').replace(/\ban\s+([ivx]+|\d{1,2})\b/gi, (m, r) => { const n = ROMAN[r.toUpperCase()] || Number(r); return n >= 1 && n <= 14 ? String(1791 + n) : m; }).match(/\b(1[5-9]\d\d|20\d\d)\b/g);
        return l ? [Number(l[0]), Number(l[l.length - 1])] : null;
    }
    /** la suite d’un titre → les noms qui peuvent être ceux d’une commune : « A puis de B », « A, B, C et D » ; on s’arrête à la première chose qui n’en est pas une */
    function namesAfter(rest) {
        const out = []; let s = rest;
        for (let n = 0; n < 60; n++) {
            s = s.replace(new RegExp(`^\\s*${DE}`, 'i'), ''); if (!s || STOP.test(plain(s))) break;
            const m = /^((?:l\s*['’]\s*|la\s+|le\s+|les\s+)?[^,;:()/.\d–]+?)(?=\s*(?:[,;:()/.–]|\s-\s|\d|$)|\s+(?:et|puis|ou)\s+(?:de\s|du\s|des\s|d\s*['’])|\s+(?:et|puis)\s+[A-ZÀ-Ý])/i.exec(s); if (!m) break;
            const word = m[1].trim(); if (!word) break;
            let y = null; s = s.slice(m[0].length); const p = /^\s*\(([^)]*)\)/.exec(s); if (p) { y = yearsIn(p[1]); s = s.slice(p[0].length); }
            out.push({name: word, y});
            const next = /^\s*(?:,\s*)?(?:et|puis|ou)\s+|^\s*[,/]\s*/i.exec(s); if (!next) break; s = s.slice(next[0].length);
        }
        return out;
    }
    const PART = /(?:\s+(?:nord|sud|est|ouest|centre|ville|campagne|exterieur|collines|banlieue|intra|extra|muros))+$/;
    /** town : cherche une commune d’un département par son nom écrit ; son nom entier, sinon le seul nom qui commence (ou finit) comme lui
     *  (« Carhaix » → Carhaix-Plouguer). list : les communes du département [{ins, name, lat, lon}] */
    function towner(list) {
        const all = (list || []).map(c => [fold(c.name), c]), by = new Map(); all.forEach(([f, c]) => { if (!by.has(f)) by.set(f, c); });
        const one = f => { if (f.length < 2) return null; if (by.has(f)) return by.get(f); if (f.length < 4) return null;
            const a = all.filter(x => x[0].startsWith(f + ' ')); if (a.length === 1) return a[0][1]; if (a.length) return null; const b = all.filter(x => x[0].endsWith(' ' + f)); return b.length === 1 ? b[0][1] : null; };
        return name => { const f = fold(name), g = f.replace(PART, ''); return one(f) || (g !== f ? one(g) : null); }; // « Tours-nord », « Lyon Campagne » : la place de la ville, le nom écrit
    }
    /**
     * les bureaux qu’une ligne de la liste nomme : [{name (tel qu’il est écrit), ins, lat, lon, y}]. town(nom) → la commune, ou null ; no(nom) → vrai
     * pour un nom de département ou de région. Un nom écrit avec une majuscule mais qui n’est plus une commune (« Collinée ») reste, sans position.
     */
    function officesIn(kind, title, town, no = () => false) {
        const t = String(title || '').replace(/\u00a0/g, ' ').replace(/(hypoth[èe]ques|paix|bureau|enregistrement)(?=(?:de|du|des|d['’])\s?[A-ZÀ-Ý])/g, '$1 ').replace(/\s+/g, ' '), flat = plain(t).length === t.length ? plain(t) : t, out = new Map();
        for (const rx of RX[kind] || []) {
            rx.lastIndex = 0; let m;
            while ((m = rx.exec(flat))) {
                if (m[0] === '') { rx.lastIndex++; continue; }
                const rest = t.slice(m.index + m[0].length), strong = /^\s*(?:de\s|du\s|des\s|d\s*['’]|[A-ZÀ-Ý])/.test(rest);
                for (const {name, y} of strong ? namesAfter(rest) : []) {
                    const c = town(name) || (/^\s*du\s/i.test(rest) ? town(`Le ${name}`) : null) || (/^\s*des\s/i.test(rest) ? town(`Les ${name}`) : null);
                    if (!c && (no(name) || !/^(?:[Ll]\s*['’]\s*|[Ll]a\s+|[Ll]e\s+|[Ll]es\s+)?[A-ZÀ-Ý]/.test(name) || !/[a-zà-ÿ]/.test(name.replace(/^(?:la|le|les|l['’])\s*/i, '')) || name.split(/\s+/).length > 5 || fold(name).length < 3)) break;
                    const same = c && [fold(name), fold(`Le ${name}`), fold(`Les ${name}`)].includes(fold(c.name)), said = same ? c.name : /^\s*du\s/i.test(rest) ? `Le ${name}` : /^\s*des\s/i.test(rest) && name === namesAfter(rest)[0]?.name && !/,|\set\s/.test(rest) ? `Les ${name}` : name.replace(/^(la|le|les)\s/, w => w[0].toUpperCase() + w.slice(1));
                    const key = same ? c.ins : 'n' + fold(said); if (!out.has(key)) out.set(key, {name: said, ins: c?.ins || '', lat: c?.lat ?? null, lon: c?.lon ?? null, y});
                }
            }
            if (out.size) break;
        }
        return [...out.values()];
    }
    /** tous les bureaux d’une sorte qu’un département de la liste nomme, un seul par nom : [{name, ins, lat, lon, from, to, rows: [{title, cote, dates, from, to}]}]
     *  rows : ses inventaires ; list : ses communes ; no(nom) : un nom de département ou de région */
    function catalogue(kind, rows, list, no) {
        const town = towner(list), by = new Map();
        for (const r of rows || []) {
            if (r.k !== KINDS[kind].inv) continue; const l = officesIn(kind, r.title, town, no);
            for (const o of l) { const k = fold(o.name), g = by.get(k) || {name: o.name, ins: o.ins, lat: o.lat, lon: o.lon, from: 0, to: 0, rows: []}, y = l.length > 1 && o.y ? o.y : [year(r.from) || o.y?.[0] || 0, year(r.to) || o.y?.[1] || 0];
                if (!g.ins && o.ins) Object.assign(g, {ins: o.ins, lat: o.lat, lon: o.lon}); if (y[0]) g.from = g.from ? Math.min(g.from, y[0]) : y[0]; if (y[1]) g.to = Math.max(g.to, y[1]);
                g.rows.push({title: r.title, cote: r.cote || '', dates: r.dates || '', from: y[0], to: y[1], i: r.i}); by.set(k, g); }
        }
        return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    /** ce que l’app propose pour une commune : les bureaux nommés, le plus probable d’abord. need = {ins, name, lat, lon, year, seat (chef-lieu du canton d’avant
     *  2015), seatName, arr (chef-lieu d’arrondissement)} → [{…, km, why: 'ici'|'canton'|'arr'|'km'|'', dated: vrai si ses registres vont avec l’année}] */
    function propose(kind, cat, need, {limit = 5, km = 60} = {}) {
        const y = year(need.year), n = fold(need.name), seat = fold(need.seatName), arr = fold(need.arr);
        const out = (cat || []).map(o => {
            const f = fold(o.name).replace(PART, ''), d = kmOf(need.lat, need.lon, o.lat, o.lon);
            const why = (need.ins && o.ins === need.ins) || (n && f === n) ? 'ici' : (kind === 'jp' || kind === 'enr') && ((need.seat && o.ins === need.seat) || (seat && f === seat)) ? 'canton' : kind === 'hyp' && arr && f === arr ? 'arr' : d != null ? 'km' : '';
            return {...o, km: d == null ? null : Math.round(d), why, dated: !y || ((!o.from || y >= o.from) && (!o.to || y <= o.to))};
        }).filter(o => o.why && (o.why !== 'km' || o.km <= km));
        const rank = {ici: 0, canton: 1, arr: 1, km: 2};
        return out.sort((a, b) => (b.dated - a.dated) || rank[a.why] - rank[b.why] || (a.km ?? 9e3) - (b.km ?? 9e3) || a.name.localeCompare(b.name, 'fr')).slice(0, limit);
    }

    /* ═════════ ses ancêtres, bureau par bureau ═════════ */
    /** people : [{id, name, y, place, how}] ; places : {id: {name, ins, dep, lat, lon}} → {offices: [{office, people, many}], missing: [{place, people, other}], n}
     *  Un ancêtre à qui deux bureaux peuvent aller est compté dans les deux, et c’est dit (many). */
    function group(ix, kind, people, places) {
        const of = new Map(), miss = new Map();
        for (const p of people || []) {
            const pl = places?.[p.place]; if (!pl) continue; const r = find(ix, kind, pl, p.y);
            if (r.state === 'ok' || r.state === 'many') { for (const x of r.list) { const k = Number(x.office.id), g = of.get(k) || {office: x.office, people: [], many: 0}; g.people.push({...p, many: r.state === 'many', town: pl.name}); if (r.state === 'many') g.many++; of.set(k, g); } continue; }
            const q = placeOf(pl), k = q.ins || `${bare(q.name)}|${q.dep}`, g = miss.get(k) || {place: pl, people: [], other: r.all}; g.people.push({...p, town: pl.name}); if (r.all.length) g.other = r.all; miss.set(k, g);
        }
        const s = (a, b) => b.people.length - a.people.length, by = l => l.forEach(g => g.people.sort((a, b) => (a.y || 0) - (b.y || 0) || a.name.localeCompare(b.name, 'fr')));
        const offices = [...of.values()].sort((a, b) => s(a, b) || nameOf(a.office).localeCompare(nameOf(b.office), 'fr')), missing = [...miss.values()].sort((a, b) => s(a, b) || a.place.name.localeCompare(b.place.name, 'fr'));
        by(offices); by(missing); return {offices, missing, n: (people || []).length};
    }

    /* ═════════ le tableur ═════════ */
    const COLS = [['kind', 'Sorte'], ['commune', 'Commune'], ['ins', 'Code INSEE'], ['dep', 'Département'], ['name', 'Bureau'], ['alias', 'Nom d’usage'], ['y1', 'Depuis'], ['y2', 'Jusqu’à'], ['cote', 'Cote'], ['service', 'Service d’archives'], ['address', 'Salle de lecture'], ['url', 'Lien'], ['note', 'Note']];
    const HEADS = {kind: ['sorte', 'type', 'kind'], commune: ['commune', 'ville', 'village', 'lieu', 'paroisse'], ins: ['code insee', 'insee', 'code commune', 'code'], dep: ['departement', 'dep', 'dept'], name: ['bureau', 'nom du bureau', 'nom'], alias: ['nom d usage', 'alias'], y1: ['depuis', 'de', 'debut', 'annee debut', 'a partir de'],
        y2: ['jusqu a', 'jusqu en', 'a', 'fin', 'annee fin'], cote: ['cote', 'cotes'], service: ['service d archives', 'service', 'archives'], address: ['salle de lecture', 'adresse'], url: ['lien', 'url', 'site'], note: ['note', 'notes', 'remarque']};
    const KWORDS = {enr: /enreg|succession|3 ?q|fisc/, jp: /paix|4 ?u|canton/, hyp: /hypoth|4 ?q|foncier/, rec: /recrut|matricul|1 ?r|armee|milit/};
    const kindOf = v => { const f = fold(v); return KINDS[f] ? f : ORDER.find(k => KWORDS[k].test(f)) || ''; };
    /** la matrice d’un tableur : une ligne par commune et par bureau ; un bureau sans commune a sa ligne à lui. t(texte) : la langue de la page */
    function toRows(D, {t = s => s, kinds = ORDER} = {}) {
        const by = new Map(); (D.communes || []).forEach(l => { const k = Number(l.bureau_id); if (!by.has(k)) by.set(k, []); by.get(k).push(l); });
        const rows = [], put = (o, l) => rows.push(COLS.map(([k]) => (k === 'kind' ? t(KINDS[o.kind].name) : ['commune', 'ins'].includes(k) ? l?.[k] || '' : k === 'dep' ? l?.dep || o.dep || '' : ['y1', 'y2'].includes(k) ? (l ? l[k] : o[k]) || '' : o[k] || '')));
        for (const o of (D.offices || []).filter(x => kinds.includes(x.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.name.localeCompare(b.name, 'fr'))) { const l = by.get(Number(o.id)) || []; if (!l.length) put(o, null); l.sort((a, b) => a.commune.localeCompare(b.commune, 'fr') || (a.y1 || 0) - (b.y1 || 0)).forEach(x => put(o, x)); }
        return [COLS.map(c => t(c[1])), ...rows];
    }
    /** un tableur → ce que l’app en ferait : {items: [{kind, office: {…}, commune: {…}|null, y1, y2, line}], bad: [{line, why: 'kind'|'name'}], cols, noHead} */
    function fromRows(m, {t = s => s, kind = ''} = {}) {
        const rows = (m || []).map(r => (r || []).map(c => String(c ?? '').trim())), head = (rows[0] || []).map(fold), cols = {};
        for (const [k, label] of COLS) { const i = head.findIndex((h, j) => h && !Object.values(cols).includes(j) && (h === fold(t(label)) || h === fold(label) || HEADS[k].includes(h))); if (i >= 0) cols[k] = i; }
        const noHead = cols.name === undefined, items = [], bad = [];
        if (noHead) { if ((rows[0] || []).length >= 2) Object.assign(cols, {commune: 0, name: 1, y1: 2, y2: 3, cote: 4}); else return {items, bad, cols: {}, noHead}; }
        const at = (r, k) => (cols[k] === undefined ? '' : r[cols[k]] || '');
        rows.slice(noHead ? 0 : 1).forEach((r, i) => {
            const line = i + (noHead ? 1 : 2); if (!r.some(Boolean)) return; const k = kindOf(at(r, 'kind')) || (at(r, 'kind') ? '' : kind || 'enr'), name = at(r, 'name'), y1 = year(at(r, 'y1')), y2 = year(at(r, 'y2')); if (!k) return bad.push({line, why: 'kind'}); if (!name) return bad.push({line, why: 'name'});
            const ins = /^\d{4}$/.test(at(r, 'ins')) ? '0' + at(r, 'ins') : at(r, 'ins').toUpperCase(), d = at(r, 'dep'), dep = /^\d$/.test(d) ? '0' + d : /^(\d{2,3}|2[ab])$/i.test(d) ? d.toUpperCase() : depOf(ins), commune = at(r, 'commune');
            items.push({line, kind: k, office: {name, dep, alias: at(r, 'alias'), cote: at(r, 'cote'), service: at(r, 'service'), address: at(r, 'address'), url: /^https?:\/\//i.test(at(r, 'url')) ? at(r, 'url') : '', note: at(r, 'note'), ...(commune ? {} : {y1, y2})}, commune: commune ? {name: commune, ins: okIns(ins) ? ins : '', dep} : null, y1: commune ? y1 : 0, y2: commune ? y2 : 0});
        });
        return {items, bad, cols, noHead};
    }

    /* ═════════ la carte : une couleur par bureau ═════════ */
    const PALETTE = ['#0066cc', '#cc4700', '#00805a', '#7a47db', '#b00020', '#8a6d00', '#00778a', '#b0307c', '#4c6b00', '#5b4a3f', '#1f3d99', '#d07800'];
    const colorOf = (o, mode = 'bureau') => (/^#[0-9a-f]{6}$/i.test(o?.color || '') ? o.color : mode === 'un' ? '#0066cc' : mode === 'sorte' ? PALETTE[ORDER.indexOf(o.kind)] || PALETTE[0] : PALETTE[Math.abs(Number(o?.id) || 0) % PALETTE.length]);

    return {KINDS, ORDER, SOURCES, plain, fold, bare, year, okIns, depOf, kmOf, nameOf, placeOf, sameTown, index, spanOf, covers, linksOf, find, yearsIn, namesAfter, towner, officesIn, catalogue, propose, group, COLS, kindOf, toRows, fromRows, PALETTE, colorOf};
});
