/* LCNDA — 📚 « Regarde là » : les calculs (sans écran), sur la liste officielle des inventaires d'archives (départements et communes,
 * data.gouv.fr, d'après les fichiers ouverts de FranceArchives, Licence Ouverte 2.0) : assets/data/ri-inventaires.json.gz et
 * ri-communes.json.gz (licences : ri-LICENCES.txt), rangée par sorte, par commune et par années.
 *   window.LCNDA_INVENTAIRES = {make(liste, communes), KINDS, NEEDS, OPTS, fold, pieces, ranges, subKey, showKey, depOf}
 *   make(…) → X : chercher dans la liste (X.search) ; dire où regarder pour un acte qui manque — la commune, le chef-lieu du canton,
 *   les plus proches, le département — et pourquoi (X.look) ; dire ce que chaque numéro veut dire dans un département, d'après ses
 *   vrais inventaires (X.series), et quel inventaire contient une cote (X.holder).
 * Aucun texte tout fait ici, sauf les noms des sortes : l'écran écrit les phrases (heritage-regarde-la-ui.js). Rien ne part sur
 * Internet. Chargé à la demande (LCNDA_LAZY, groupe « regardeLa »). Essai : tests/test-regarde-la.js.
 */
(function (root, make) {
    const M = make();
    if (typeof module === 'object' && module.exports) module.exports = M; else root.LCNDA_INVENTAIRES = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /** les sortes : [pictogramme, nom, nom court] */
    const KINDS = {
        ec: ['📖', 'Registres paroissiaux et d’état civil', 'Registres'], td: ['📇', 'Tables décennales', 'Tables'], not: ['✒️', 'Notaires', 'Notaires'],
        enr: ['🧾', 'Enregistrement, contrôle des actes', SENS('Enregistrement', 'registration')], hyp: ['🏦', 'Hypothèques', 'Hypothèques'], cad: ['🗺', 'Cadastre, compoix, terriers', 'Cadastre'],
        rec: ['🏠', 'Recensements', 'Recensements'], mil: ['🎖️', 'Armée, recrutement', 'Armée'], jp: ['⚖️', 'Justices de paix', 'Justice de paix'],
        jus: ['🏛', 'Tribunaux et justices d’autrefois', 'Tribunaux'], pri: ['⛓', 'Prisons', 'Prisons'], hop: ['🏥', 'Hôpitaux, hospices, enfants assistés', 'Hôpitaux'],
        com: ['🏘', 'Archives de la commune', 'Commune'], eco: ['🎒', 'Écoles', 'Écoles'], fam: ['👪', 'Familles et seigneuries', 'Familles'],
        rel: ['⛪', 'Paroisses, couvents, abbayes', 'Église'], etr: ['🛂', 'Étrangers, passeports', 'Étrangers'], gue: ['🕊', 'Guerres : victimes, combattants, dommages', 'Guerres'],
        ent: ['🏭', 'Entreprises, métiers', 'Entreprises'], ele: ['🗳', 'Élections', 'Élections'], bn: ['📜', 'Biens nationaux, émigrés', 'Biens nationaux'], aut: ['📁', 'Autre', 'Autre'],
    };
    /** pour chaque acte qui manque : les sortes à regarder, dans l'ordre, et jusqu'où (c commune · k chef-lieu du canton · n les plus proches · d tout le département) */
    const NEEDS = {
        birth: [['ec', 'cd'], ['td', 'cd'], ['com', 'c'], ['hop', 'ckn', 'foundling']],
        marriage: [['ec', 'cd'], ['not', 'ckn'], ['td', 'cd'], ['enr', 'ckn'], ['com', 'c']],
        death: [['ec', 'cd'], ['enr', 'ckn'], ['td', 'cd'], ['com', 'c'], ['hop', 'ckn', 'patient']],
        parents: [['ec', 'cd'], ['not', 'ckn'], ['jp', 'ckn'], ['rec', 'cd'], ['com', 'c']],
        contract: [['not', 'ckn'], ['enr', 'ckn']],
        succession: [['enr', 'ckn'], ['not', 'ckn'], ['jp', 'ckn'], ['hyp', 'N']],
        census: [['rec', 'cd'], ['com', 'c']],
        military: [['mil', 'Nd'], ['com', 'c']],
        /* les autres sujets de « L'ajouter pour » (heritage-regarde-la.js : MORE) : chaque sorte de papier de la liste en a au moins un */
        children: [['ec', 'cd'], ['td', 'cd'], ['rec', 'cd'], ['com', 'c']], divorce: [['jus', 'Nd'], ['ec', 'cd']], guardian: [['jp', 'ckn'], ['not', 'ckn']], foundling: [['hop', 'cknd'], ['ec', 'cd'], ['com', 'c']], family: [['fam', 'cnd']],
        land: [['cad', 'cd'], ['hyp', 'Nd'], ['not', 'ckn'], ['enr', 'ckn'], ['com', 'c']], sales: [['hyp', 'Nd'], ['not', 'ckn'], ['enr', 'ckn']], will: [['not', 'ckn'], ['enr', 'ckn']], national: [['bn', 'cd'], ['com', 'c']],
        job: [['ent', 'cnd'], ['com', 'c']], school: [['eco', 'cnd'], ['com', 'c']], vote: [['ele', 'cd'], ['com', 'c']], passport: [['etr', 'cd'], ['com', 'c']], church: [['rel', 'cnd'], ['com', 'c']], hospital: [['hop', 'cknd'], ['com', 'c']],
        war: [['gue', 'cd'], ['mil', 'Nd'], ['com', 'c']], trial: [['jus', 'Nd'], ['pri', 'Nd'], ['jp', 'ckn'], ['com', 'c']], town: [['com', 'c']],
    };
    /** pour un sujet, les mots du titre qui le font monter */
    const WISH = {divorce: /divorce|premiere instance|tribunal civil/, guardian: /tutelle|conseils? de famille|emancipation/, foundling: /enfants? (trouve|assiste|abandonne|naturel)|assistance/, land: /cadastr|matrice|compoix|terrier/, sales: /hypotheque|transcription|vente/, will: /testament/,
        national: /biens nationaux|emigre/, job: /metier|corporation|ouvrier|apprenti|usine|manufacture|entreprise/, school: /ecole|college|lycee|instituteur|enseignement|universite/, vote: /elect/, passport: /passeport|etranger|naturalis|emigra|immigr/, church: /pretre|cure|clerge|religieu|confrerie|couvent|abbaye|prieure/,
        hospital: /hopita|hospice|hotel dieu|malad/, war: /victime|dommage|prisonnier|pension|combattant|pupille/, trial: /assises|criminel|correctionnel|jugement|ecrou|prison/};
    /** des mots du titre qui font monter ou descendre une ligne, selon ce qu'on cherche */
    const WORDS = [
        [/microfilm|complement|supplement|reproduction|fonds iconograph|plans? et dessins/, -7, null], [/table|repertoire/, 2, ['ec', 'not', 'enr']], [/collection departementale|greffe/, 1.5, ['ec', 'td']],
        [/recrutement|matricul|conscri|tirage|classe|levee|remplac|mobilis/, 9, ['mil']], [/seconde guerre|occupation|liberation|1939|1940|prisonnier|refugie|resistan|deporte|gendarmerie|pompier|casern/, -22, ['mil']],
        [/controle des actes|insinuation|centieme denier|succession|mutation|deces|bureau/, 4, ['enr']], [/timbre|contributions|cadastre/, -9, ['enr']], [/tutelle|conseil de famille|minute|acte/, 2, ['jp']], [/listes? nominative|denombrement|recensement/, 5, ['rec']], [/agricole|industriel|chevaux|voitures|logement/, -16, ['rec']],
    ];
    /** l'inventaire d'une seule série d'une commune (« 3 N - Eaux ») : gardé seulement si cette série peut contenir l'acte */
    const SERIE_COM = {birth: ['E', 'GG'], marriage: ['E', 'GG'], death: ['E', 'GG'], parents: ['E', 'GG', 'F', 'CC'], census: ['F', 'CC'], socface: ['F', 'CC'], military: ['H', 'EE'],
        children: ['E', 'GG', 'F'], foundling: ['Q', 'GG'], land: ['G', 'CC'], national: ['N'], job: ['F', 'HH'], school: ['R', 'GG'], vote: ['K'], passport: ['I', 'FF'], church: ['P', 'GG'], hospital: ['Q', 'GG'], war: ['H', 'EE'], trial: ['I', 'FF'], town: 0};
    NEEDS.socface = NEEDS.census;
    const OPTS = {km: 20, max: 6, each: 2, order: null, off: [], w: false, strict: false, name: true, communes: true};
    const LIG = {'œ': 'oe', 'æ': 'ae', 'ß': 'ss'};
    const fold = s => String(s ?? '').toLowerCase().replace(/[œæß]/g, c => LIG[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    const depOf = ins => { const s = String(ins || '').toUpperCase(); return s.startsWith('97') ? s.slice(0, 3) : s.slice(0, 2); };
    const kmOf = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };

    /* ——— les cotes ——— */
    const LETTRES = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    /** « 3E 12/4 », « E-dépôt 5 GG 1 », « FRAD052 4 E 3 12 » → morceaux : lettres ou nombres */
    function pieces(txt) {
        const s = LETTRES(txt).replace(/\bFRAD?\d{3}[_ /]*/g, '').replace(/\b(E|H|V|O|J)[-_. ]?(DEPOT|DEPT|DEP|DPT|DT)\b\.?/g, '$1DEPOT').replace(/(\d)(E|H)[-_. ]?(DEPOT|DEPT|DEP|DPT|DT)(?=[\d\W_]|$)/g, '$1 $2DEPOT').replace(/\bE(DEP|DT|D)(?=\d|\b)/g, 'EDEPOT');
        return (s.match(/[A-Z]+|\d+/g) || []).map(x => /\d/.test(x) ? Number(x) : x);
    }
    /** les morceaux d'une cote de la liste (« 4 E 3 1-328 », « 3E2/1-3E2/308 ») : [{p: préfixe, a, b}] ; a = null : tout le fonds */
    function ranges(txt) {
        const out = [];
        for (const seg of String(txt || '').split(/\s*[;,]\s*|\s+et\s+/)) {
            if (!seg.trim()) continue;
            const s = LETTRES(seg).replace(/\bFRAD?\d{3}[_ /]*/g, '').replace(/\b(E|H|V|O)[-_. ](DEPOT|DEP|DPT)/g, '$1$2').replace(/\bO-SUPPL/g, 'OSUPPL');
            const m = s.split(/\s*(?:-|–|—|\bA\b)\s*(?=\d)/).filter(x => x.trim());
            const L = pieces(m[0]), R = m.length === 2 ? pieces(m[1]) : null;
            if (!L.length) continue;
            const last = L[L.length - 1];
            if (R && typeof last === 'number' && typeof R[R.length - 1] === 'number' && L.some(x => typeof x === 'string')) {
                const e = R[R.length - 1];
                if (R.length === 1 || (R.length === L.length && L.slice(0, -1).every((x, i) => x === R[i]))) { if (e >= last) { out.push({p: L.slice(0, -1), a: last, b: e}); continue; } }
            }
            out.push({p: L, a: null, b: null});
        }
        return out;
    }
    /** la sous-série : « 3 E », « 4 U », « W », « E-dépôt »… */
    const subKey = p => { const i = p.findIndex(x => typeof x === 'string'); if (i < 0) return ''; const L = p[i]; return /^(W|WR)$/.test(L) ? 'W' : /DEPOT$/.test(L) ? L : i === 1 ? p[0] + ' ' + L : i === 0 ? L : ''; };
    const showKey = k => k.replace(/^(\d* ?)EDEPOT$/, '$1E dépôt').replace(/HDEPOT$/, 'H dépôt').replace(/VDEPOT$/, 'V dépôt').replace(/ODEPOT$/, 'O dépôt').replace(/\bMI$/, 'Mi').replace(/\bFI$/, 'Fi').replace(/\bNUM$/, 'Num');

    /** data = inventaires.json ; com = communes.json */
    function make(data, com) {
        const K = data.meta.kinds, c = data.cols, N = data.meta.n;
        const span = new Map(); { let i = 0; for (const [d, n] of c.dep) { span.set(d, [i, i + n]); i += n; } }
        const depAt = new Array(N); for (const [d, [a, b]] of span) for (let i = a; i < b; i++) depAt[i] = d;
        /* les communes */
        const ix = new Map(), byName = new Map();
        com.ins.forEach((ins, i) => { ix.set(ins, i); const f = fold(com.nom[i]); (byName.get(f) || byName.set(f, []).get(f)).push(i); const g = f.replace(/^(le|la|les|l) /, ''); if (g !== f) (byName.get(g) || byName.set(g, []).get(g)).push(i); });
        const now = ins => { let s = String(ins || ''); for (let n = 0; n < 4 && s && !ix.has(s) && com.succ?.[s]; n++) s = com.succ[s]; return ix.has(s) ? s : ''; };
        const at = ins => { const s = now(ins); if (!s) return null; const i = ix.get(s), k = com.can[i] === 99999 ? -1 : i + com.can[i]; return {ins: s, name: com.nom[i], lat: com.la[i] / 1000, lon: com.lo[i] / 1000, dep: depOf(s), seat: k >= 0 ? com.ins[k] : '', seatName: k >= 0 ? com.nom[k] : ''}; };
        const depName = d => com.dep?.[d] || d;
        /** « Arc-en » → les communes qui commencent ainsi (les noms exacts d'abord) */
        function towns(q, limit = 12, dep = '') {
            const m = String(q || '').match(/^(.*?)(?:[\s,(]+(\d{2,3}|2[abAB])\)?)?\s*$/), f = fold(m ? m[1] : q), d = dep || (m?.[2] || '').toUpperCase(); if (f.length < 2) return [];
            const out = [], seen = new Set();
            const put = i => { if (!seen.has(i) && (!d || depOf(com.ins[i]) === d)) { seen.add(i); out.push(at(com.ins[i])); } };
            (byName.get(f) || []).forEach(put);
            for (const [n, l] of byName) { if (out.length > limit * 6) break; if (n !== f && n.startsWith(f)) l.forEach(put); }
            return out.sort((a, b) => (fold(b.name) === f) - (fold(a.name) === f) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'fr')).slice(0, limit);
        }
        const insOf = c.ins.map(s => s ? now(s) : '');
        const row = i => ({i, src: c.src[i], dep: depAt[i], ins: insOf[i], k: K[c.k[i]], title: c.t[i], dates: c.d[i], from: c.a[i] || 0, to: c.b[i] || 0, cote: c.c[i]});
        /** W récent (après 1940) : à part */
        const isW = i => /\d\s?W\b/.test(c.c[i]) || /^\d+\s?W\b/.test(c.t[i]);

        /* ——— chercher dans la liste ——— */
        let hay = null;
        const hayOf = i => { hay ||= new Array(N); return hay[i] ??= ' ' + fold([c.t[i], insOf[i] ? com.nom[ix.get(insOf[i])] : '', KINDS[K[c.k[i]]]?.[1], c.c[i], c.d[i]].join(' ')) + ' ' + LETTRES(c.c[i]).replace(/[^A-Z0-9]/g, '').toLowerCase() + ' '; };
        function search(o = {}) {
            const words = fold(o.q || '').split(' ').filter(Boolean), stuck = LETTRES(o.q || '').replace(/[^A-Z0-9]/g, '').toLowerCase(), cote = /^\s*\d{0,4}\s?[A-Za-zÀ-ÿ]{1,8}[\s/-]?\d/.test(o.q || '');
            const [a, b] = o.dep ? span.get(o.dep) || [0, 0] : [0, N], ks = o.k?.length ? new Set([].concat(o.k)) : null, ins = o.ins ? now(o.ins) : '', res = [];
            for (let i = a; i < b; i++) {
                if (ks && !ks.has(K[c.k[i]])) continue;
                if (ins && insOf[i] !== ins) continue;
                if (o.src && c.src[i] !== o.src) continue;
                const f = c.a[i], t = c.b[i] || f;
                if (o.from && t && t < o.from) continue;
                if (o.to && f && f > o.to) continue;
                if ((o.from || o.to) && !f && !t && o.strict) continue;
                if (o.w === false && isW(i)) continue;
                if (words.length) { const h = hayOf(i); if (!(words.every(w => h.includes(w.length < 3 ? ' ' + w + ' ' : ' ' + w) || (w.length > 3 && h.includes(w))) || (cote && h.includes(' ' + stuck)))) continue; }
                res.push(i);
            }
            const off = o.offset || 0, lim = o.limit ?? 50;
            return {total: res.length, rows: res.slice(off, off + lim).map(row), all: res};
        }

        /* ——— « regarde là » ——— */
        /** need = {kind, ins | lat+lon+dep | dep, from, to, name} ; o = réglages (OPTS) → {items: [{…row, level, km, place, why: [[code, vars]], score}], place, dep, groups} */
        function look(need, o = {}) {
            const O = {...OPTS, ...o}, P = need.ins ? at(need.ins) : null, dep = P?.dep || need.dep || '', la = P?.lat ?? need.lat, lo = P?.lon ?? need.lon;
            const out = {place: P, dep, items: [], known: span.has(dep) ? span.get(dep)[1] - span.get(dep)[0] : 0};
            if (!span.has(dep)) return out;
            const plan = (O.order ? O.order.map(k => (NEEDS[need.kind] || []).find(x => x[0] === k)).filter(Boolean) : NEEDS[need.kind] || []).filter(([k]) => !O.off.includes(k));
            const [a, b] = span.get(dep), from = need.from || need.to || 0, to = need.to || need.from || 0, per = new Map(plan.map(([k]) => [k, []])), rank = new Map(plan.map(([k], i) => [k, i]));
            const seat = P?.seat && P.seat !== P.ins ? P.seat : '';
            const surname = O.name && need.name ? fold(need.name) : '';
            const fam = [];
            for (let i = a; i < b; i++) {
                const k = K[c.k[i]], pl = per.get(k), nameHit = surname.length > 3 && (k === 'fam' || k === 'aut' || k === 'not') && fold(c.t[i]).split(' ').includes(surname) && !insOf[i];
                if (!pl && !nameHit) continue;
                if (!O.communes && c.src[i] === 'C') continue;
                const f = c.a[i], t = c.b[i] || f, dated = !!(f || t);
                if (from && dated && (t < from - (O.strict ? 0 : 1) || f > to + (O.strict ? 0 : 1))) continue;
                if (from && !dated && O.strict) continue;
                if (!O.w && isW(i) && (!dated || !to || to < 1935 && f >= 1930)) continue;
                const why = [], ins = insOf[i];
                let level = '', km = null, score = 0; // la sorte d'abord, puis la distance, puis les dates
                if (nameHit && !pl) { fam.push({...row(i), level: 'f', km: null, place: '', why: [['name', {}]].concat(dated && from ? [['covers', {from: f, to: t}]] : []), score: 30}); continue; }
                const plc = plan[rank.get(k)][1], tous = /d/.test(plc);
                if (ins && P && ins === P.ins) { level = 'c'; score = 100; why.push(['commune', {place: P.name}]); }
                else if (ins && seat && ins === seat && /[kN]/.test(plc)) { level = 'k'; score = 97; km = kmOf(la, lo, com.la[ix.get(ins)] / 1000, com.lo[ix.get(ins)] / 1000); why.push(['seat', {place: P.seatName, km: Math.round(km)}]); }
                else if (ins && la != null && /[nN]/.test(plc)) { km = kmOf(la, lo, com.la[ix.get(ins)] / 1000, com.lo[ix.get(ins)] / 1000); if (km > (plc.includes('N') ? 90 : O.km)) continue; level = 'n'; score = 94 - km * (plc.includes('N') ? .4 : 1.2); why.push(['near', {place: com.nom[ix.get(ins)], km: Math.max(1, Math.round(km))}]); }
                else if (!ins && /[dnkN]/.test(plc)) { if (!/d/.test(plc) && O.nodep) continue; level = 'd'; score = tous ? 97 : 58; why.push(['dep', {place: depName(dep)}]); }
                else continue;
                if (from && dated) { const cov = (Math.min(t, to) - Math.max(f, from) + 1) / (to - from + 1); score += 8 * Math.max(0, Math.min(1, cov)); why.push([cov >= .999 ? 'covers' : 'partly', {from: f, to: t}]); if (t - f > 250) score -= 1; }
                else if (!dated) { score -= 12; why.push(['undated', {}]); }
                if (isW(i)) { score -= 25; why.push(['recent', {}]); }
                if (!c.c[i]) { score -= 2; why.push(['nocote', {}]); }
                if (k === 'com' || k === 'not') {
                    const L = [...new Set(ranges(c.c[i]).map(r => subKey(r.p).replace(/^\d+ /, '')))].filter(Boolean);
                    if (k === 'com' && SERIE_COM[need.kind] !== 0 && L.length && L.every(x => /^([A-Z]|([A-J])\2)$/.test(x) && !SERIE_COM[need.kind]?.includes(x))) continue;
                    if (k === 'not' && L.length && L.every(x => x === 'J')) score -= 24; // des papiers privés, pas des minutes
                }
                const ft = fold(c.t[i]); let non = false; for (const [re, n, ks] of WORDS) if ((!ks || ks.includes(k)) && re.test(ft)) { score += n; non ||= n < -20; } if (non) continue;
                if (WISH[need.kind]?.test(ft)) score += 6;
                if (plan[rank.get(k)][2]) { why.push([plan[rank.get(k)][2], {}]); score -= 60; } // « si c'est un enfant trouvé », « s'il est mort à l'hôpital » : en dernier
                per.get(k).push({...row(i), level, km, place: ins ? com.nom[ix.get(ins)] : '', why, score: score - rank.get(k) * 9});
            }
            const items = [];
            for (const [k, l] of per) {
                l.sort((x, y) => y.score - x.score || x.title.length - y.title.length);
                const seen = new Set(), keep = [];
                for (const x of l) { const id = x.level + fold(x.title).slice(0, 60); if (seen.has(id)) continue; seen.add(id); keep.push(x); }
                // une fois la commune ou le canton trouvé, les voisins ne servent plus que pour les notaires (on allait chez l'un ou chez l'autre)
                const best = keep[0]?.level, cut = k === 'not' ? O.each + 1 : O.each;
                const got = keep.filter((x, i) => i === 0 || x.level === best || (k === 'not' && x.level !== 'd') || (/^(ec|td|rec)$/.test(k) && /[cd]/.test(x.level + best)) || (k === 'enr' && to && to < 1792 && x.level === 'd')).slice(0, cut);
                got.forEach((x, i) => items.push({...x, more: i === got.length - 1 ? Math.max(0, keep.filter(y => y.level === x.level).length - got.filter(y => y.level === x.level).length) : 0}));
            }
            items.sort((x, y) => y.score - x.score);
            // d'abord une ligne de chaque sorte, puis les suivantes
            const first = [], rest = [], done = new Set();
            for (const x of items) { if (done.has(x.k)) rest.push(x); else { done.add(x.k); first.push(x); } }
            // une ligne « si… » (enfant trouvé, mort à l'hôpital) passe toujours après les registres ordinaires
            const si = x => plan[rank.get(x.k)][2] ? 1 : 0, tous = [...first, ...rest];
            out.items = [...tous.filter(x => !si(x)), ...tous.filter(si)].slice(0, O.max).concat(fam.slice(0, 2));
            out.total = items.length + fam.length;
            return out;
        }

        /* ——— expliquer une cote ——— */
        const tables = new Map();
        /** ce que chaque sous-série veut dire dans ce département, d'après ses propres inventaires : [{key, n, kinds: [[sorte, n]], titles, from, to, ex}] */
        function series(dep) {
            if (tables.has(dep)) return tables.get(dep);
            const m = new Map(), [a, b] = span.get(dep) || [0, 0];
            for (let i = a; i < b; i++) {
                if (c.src[i] === 'C') continue;
                const seen = new Set();
                for (const r of ranges(c.c[i])) {
                    const key = subKey(r.p); if (!key || key.length > 10 || seen.has(key)) continue; seen.add(key);
                    const s = m.get(key) || m.set(key, {key, n: 0, k: {}, rows: [], from: 0, to: 0}).get(key);
                    s.n++; const k = K[c.k[i]]; s.k[k] = (s.k[k] || 0) + 1; if (s.rows.length < 400) s.rows.push(i);
                    if (c.a[i] && (!s.from || c.a[i] < s.from)) s.from = c.a[i]; if (c.b[i] > s.to) s.to = c.b[i];
                }
            }
            const l = [...m.values()].map(s => ({key: s.key, show: showKey(s.key), n: s.n, kinds: Object.entries(s.k).sort((x, y) => y[1] - x[1]), rows: s.rows, from: s.from, to: s.to}));
            l.sort((x, y) => y.n - x.n); tables.set(dep, l); return l;
        }
        /** l'inventaire qui contient cette cote (le plus précis d'abord) */
        function holder(cote, dep, src = 'D', ins = '') {
            const G = pieces(cote), [a, b] = span.get(dep) || [0, 0], out = []; if (!G.length || !G.some(x => typeof x === 'string')) return out;
            for (let i = a; i < b; i++) {
                if (c.src[i] !== src || (ins && insOf[i] !== ins)) continue;
                for (const r of ranges(c.c[i])) {
                    if (r.p.length > G.length || !r.p.every((x, j) => x === G[j])) continue;
                    if (r.a == null) { out.push([r.p.length, 0, i]); break; }
                    const v = G[r.p.length]; if (typeof v === 'number' && v >= r.a && v <= r.b) { out.push([r.p.length + 1, r.b - r.a, i]); break; }
                }
            }
            return out.filter(x => x[0] > 1).sort((x, y) => y[0] - x[0] || x[1] - y[1]).slice(0, 5).map(x => ({...row(x[2]), sure: x[0]}));
        }
        const coverage = () => [...span].map(([d, [a, b]]) => ({dep: d, name: depName(d), n: b - a, dn: [...c.src.slice(a, b)].filter(x => x === 'D').length}));
        return {n: N, K, row, search, look, series, holder, towns, at, depName, coverage, deps: [...span.keys()], span, insOf, kmOf, ix};
    }
    return {make, KINDS, NEEDS, OPTS, fold, pieces, ranges, subKey, showKey, depOf};
});
