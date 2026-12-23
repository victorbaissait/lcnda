/* LCNDA — 🎲 Jeux de la famille (3) : la logique sans écran (testée dans Node, tests/test-jeux-famille3.js) de
 * 🧬 Quel lien de parenté ?, ✍️ Memory des signatures, 👶 Le prénom de quelle époque ? et 🛠 Le bon métier (écrans : app-jeu-famille3.js et app-jeu-famille3b.js).
 * Les personnes viennent de LCNDA_JEUX_LOGIQUE.pool (jamais les vivants, les fiches confidentielles ni les fiches « respect »), lu au moment
 * de servir ; quand l'arbre est trop petit, la famille de démonstration de LCNDA_FAMILLE2.demo() (MAZAUD, LACOMBE, DURAND, VALOMBRE). Rien n'est écrit nulle part.
 * 🧬 existait déjà comme trésor (« 🧬 Devine le lien de parenté », heritage-tresors-lot25.js : X.kin / X.kinTerm) : même calcul (l'ancêtre
 *    commun le plus proche, les générations de chaque côté) et mêmes mots, repris ici sans écran pour qu'il tourne dans Node et sans le trésor chargé.
 * window.LCNDA_FAMILLE3 = {demo, kin, epoque, metier, sig}
 */
(function (root) {
    'use strict';
    const NODE = typeof module !== 'undefined' && module.exports;
    // lus au moment de servir (et pas au chargement) : si un fichier arrive en retard ou est redemandé, celui-ci ne casse pas
    const L = () => (NODE ? require('./app-jeu-famille-logique.js') : root.LCNDA_JEUX_LOGIQUE);
    const F2 = () => (NODE ? require('./app-jeu-famille2-moteur.js') : root.LCNDA_FAMILLE2);
    const rng = (...a) => L().rng(...a), shuffle = (...a) => L().shuffle(...a);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR').replace(/\s+/g, ' ').trim();
    const pickOne = (list, rand) => list[Math.floor(rand() * list.length)];
    const demo = () => F2().demo();

    /* ═════ 🧬 Quel lien de parenté ? ═════ */
    const KIN = {'0,1': ['fils', 'fille'], '0,2': ['petit-fils', 'petite-fille'], '0,3': ['arrière-petit-fils', 'arrière-petite-fille'], '0,4': ['arrière-arrière-petit-fils', 'arrière-arrière-petite-fille'],
        '1,0': ['père', 'mère'], '2,0': ['grand-père', 'grand-mère'], '3,0': ['arrière-grand-père', 'arrière-grand-mère'], '4,0': ['arrière-arrière-grand-père', 'arrière-arrière-grand-mère'],
        '1,1': ['frère', 'sœur'], 'h1,1': ['demi-frère', 'demi-sœur'], '1,2': ['neveu', 'nièce'], '1,3': ['petit-neveu', 'petite-nièce'], '1,4': ['arrière-petit-neveu', 'arrière-petite-nièce'],
        '2,1': ['oncle', 'tante'], '3,1': ['grand-oncle', 'grand-tante'], '4,1': ['arrière-grand-oncle', 'arrière-grand-tante'],
        '2,2': ['cousin germain', 'cousine germaine'], '3,3': ['cousin issu de germain', 'cousine issue de germain'], '4,4': ['cousin issu d’issu de germain', 'cousine issue d’issue de germain'],
        '2,3': ['neveu à la mode de Bretagne', 'nièce à la mode de Bretagne'], '3,2': ['oncle à la mode de Bretagne', 'tante à la mode de Bretagne']};
    const kin = {
        KIN,
        /** families [{a, b, c}] → {par: enfant → [parents], kids: parent → [enfants]} */
        links(fams) {
            const par = new Map(), kids = new Map();
            (fams || []).forEach(f => (f.c || []).forEach(c => {
                const l = par.get(c) || []; [f.a, f.b].forEach(x => { if (!x) return; if (!l.includes(x)) l.push(x); const k = kids.get(x) || []; if (!k.includes(c)) k.push(c); kids.set(x, k); }); par.set(c, l);
            }));
            return {par, kids};
        },
        /** les ancêtres de id sur 5 générations : ancêtre → chemin [id … ancêtre] */
        up(par, id) { const m = new Map([[id, [id]]]); let cur = [id]; for (let g = 1; g <= 5 && cur.length; g++) { const nx = []; cur.forEach(c => (par.get(c) || []).forEach(x => { if (m.has(x)) return; m.set(x, [...m.get(c), x]); nx.push(x); })); cur = nx; } return m; },
        /** le plus proche ancêtre commun de a et b → {anc, da, db, pa, pb, half} ou null (même calcul que le trésor) */
        of(par, a, b) {
            if (a === b) return null;
            const A = kin.up(par, a), B = kin.up(par, b); let best = null;
            A.forEach((pa, id) => { const pb = B.get(id); if (pb && (!best || pa.length + pb.length < best.pa.length + best.pb.length)) best = {anc: id, pa, pb}; });
            if (!best) return null;
            const da = best.pa.length - 1, db = best.pb.length - 1;
            let half = false;
            if (da && db) { const ca = par.get(best.pa[da - 1]) || [], cb = par.get(best.pb[db - 1]) || []; half = ca.some(x => !cb.includes(x)) || cb.some(x => !ca.includes(x)); } // un parent qu'on ne connaît pas ne prouve pas un demi-frère (comme qm_kinship)
            return {...best, da, db, half};
        },
        key: k => (k.half && k.da === 1 && k.db === 1 ? 'h' : '') + `${k.da},${k.db}`,
        /** le mot (en français ; l'écran le traduit) : « b est … de a » */
        term: (k, female) => { const t = KIN[kin.key(k)]; return t ? t[female ? 1 : 0] : ''; },
        /** l'explication : 'direct' | 'fratrie' | 'oncle' | 'cousin' | 'bretagne' */
        why: k => (k.da === 0 || k.db === 0 ? 'direct' : k.da === 1 && k.db === 1 ? 'fratrie' : k.da === 1 || k.db === 1 ? 'oncle' : k.da === k.db ? 'cousin' : 'bretagne'),
        /** 4 réponses : la bonne et 3 mots voisins (même sexe, nombres de générations proches) */
        choices(k, female, rand) {
            const good = kin.term(k, female), [da, db] = [k.da, k.db];
            const others = Object.entries(KIN).map(([key, v]) => { const [x, y] = key.replace('h', '').split(',').map(Number); return {t: v[female ? 1 : 0], d: Math.abs(x - da) + Math.abs(y - db) + rand() * 1.5}; })
                .filter(o => o.t !== good).sort((a, b) => a.d - b.d);
            return shuffle([good, ...shuffle(others.slice(0, 6), rand).slice(0, 3).map(o => o.t)], rand);
        },
        /**
         * n questions : deux personnes jouables reliées par un ancêtre commun jouable (on part de a, on monte vers un ancêtre, on redescend vers b).
         * → [{a, b, anc, da, db, half, term, why, choices, path: [ids a … anc … b]}]
         */
        questions(people, fams, n, seed) {
            const R = rng(String(seed) + ':liens'), ok = new Map(people.map(p => [p.id, p])), {par, kids} = kin.links(fams), out = [], seen = new Set(), types = new Map();
            const starts = people.filter(p => (par.get(p.id) || []).length || (kids.get(p.id) || []).length);
            if (starts.length < 2) return [];
            const cap = Math.max(2, Math.ceil(n / 4));
            for (let t = 0; t < n * 120 && out.length < n; t++) {
                const a = pickOne(starts, R), ups = [...kin.up(par, a.id).keys()].filter(x => ok.has(x));
                let cur = pickOne(ups, R); const down = Math.floor(R() * 5);
                for (let d = 0; d < down; d++) { const l = (kids.get(cur) || []).filter(x => ok.has(x)); if (!l.length) break; cur = pickOne(l, R); }
                const b = ok.get(cur); if (!b || b.id === a.id || seen.has(a.id + ':' + b.id)) continue;
                const k = kin.of(par, a.id, b.id); if (!k || !ok.has(k.anc)) continue;
                const term = kin.term(k, b.g === 'f'); if (!term) continue;
                const key = kin.key(k); if ((types.get(key) || 0) >= cap && t < n * 80) continue;
                seen.add(a.id + ':' + b.id); seen.add(b.id + ':' + a.id); types.set(key, (types.get(key) || 0) + 1);
                out.push({a: a.id, b: b.id, anc: k.anc, da: k.da, db: k.db, half: k.half, term, why: kin.why(k), choices: kin.choices(k, b.g === 'f', R), path: [...k.pa, ...k.pb.slice(0, -1).reverse()]});
            }
            return out;
        },
        /** l'ordinateur : juste avec une chance qui dépend du niveau (les liens proches sont plus faciles) */
        aiPick(q, level, rand) {
            const far = (q.da + q.db) / 8, p = (level === 'facile' ? 0.5 : level === 'difficile' ? 0.92 : 0.72) - far * 0.2;
            return rand() < p ? q.term : pickOne(q.choices.filter(c => c !== q.term), rand);
        },
    };

    /* ═════ 👶 Le prénom de quelle époque ? ═════ */
    const decade = y => Math.floor(y / 10) * 10;
    const epoque = {
        decade,
        /** le premier prénom (« Jean-Baptiste Louis » → « Jean-Baptiste ») */
        first: p => String(p.first || '').trim().split(/\s+/)[0] || '',
        /** les prénoms de l'arbre et les années de naissance de ceux qui les portent → [{k, label, g, years}] */
        names(people) {
            const m = new Map();
            people.forEach(p => { const f = epoque.first(p); if (f.length < 2 || !p.by) return; const k = fold(f); const x = m.get(k) || {k, label: f, g: p.g, years: []}; x.years.push(p.by); if (x.g !== p.g) x.g = 'u'; m.set(k, x); });
            return [...m.values()].map(x => ({...x, years: x.years.sort((a, b) => a - b)}));
        },
        /** la décennie « réponse » : celle de la naissance du milieu */
        middle: q => decade(q.years[Math.floor((q.years.length - 1) / 2)]),
        /** l'écart en décennies avec la naissance la plus proche d'un porteur du prénom */
        gap: (q, dec) => Math.min(...q.years.map(y => Math.abs(decade(y) - dec) / 10)),
        /** 10 points pile sur la décennie, 7 à 10 ans près, 4 à 20 ans, 2 à 30 ans, 1 à 40 ans, 0 au-delà */
        points: (q, dec) => [10, 7, 4, 2, 1][epoque.gap(q, dec)] || 0,
        /** les bornes du curseur : la première et la dernière décennie de l'arbre, avec de la marge */
        range(people) { const ys = people.map(p => p.by).filter(Boolean); if (!ys.length) return [1700, 2000]; return [Math.max(1500, decade(Math.min(...ys)) - 40), Math.min(2020, decade(Math.max(...ys)) + 40)]; },
        /** n prénoms différents, des époques variées d'abord */
        questions(people, n, seed) {
            const R = rng(String(seed) + ':prenoms'), all = shuffle(epoque.names(people), R), out = [], used = new Set();
            for (const q of all) { const d = epoque.middle(q); if (used.has(d) && all.length > n * 2) continue; used.add(d); out.push(q); if (out.length >= n) break; }
            for (const q of all) { if (out.length >= n) break; if (!out.includes(q)) out.push(q); }
            return out;
        },
        /** l'ordinateur vise la bonne époque à quelques décennies près */
        aiGuess(q, level, rand) { const s = level === 'facile' ? 4 : level === 'difficile' ? 1 : 2.2, n = (rand() + rand() + rand() - 1.5) * 2 * s; return epoque.middle(q) + Math.round(n) * 10; },
    };

    /* ═════ 🛠 Le bon métier ═════ */
    const jobKey = s => fold(s).replace(/[.,;]+$/, '');
    const metier = {
        key: jobKey,
        /** les métiers différents de l'arbre (le premier écrit) */
        jobs(people) { const m = new Map(); people.forEach(p => { const k = jobKey(p.job); if (k && !m.has(k)) m.set(k, String(p.job).trim()); }); return m; },
        /** n questions : une personne et 4 métiers différents de l'arbre (le sien + 3 autres) */
        questions(people, n, seed) {
            const R = rng(String(seed) + ':metiers'), jobs = metier.jobs(people), keys = [...jobs.keys()], out = [], names = new Set();
            if (keys.length < 4) return [];
            for (const p of shuffle(people.filter(x => jobKey(x.job)), R)) {
                if (names.has(fold(p.name))) continue; names.add(fold(p.name));
                const k = jobKey(p.job), others = shuffle(keys.filter(x => x !== k), R).slice(0, 3);
                out.push({id: p.id, job: jobs.get(k), choices: shuffle([k, ...others], R).map(x => jobs.get(x))});
                if (out.length >= n) break;
            }
            return out;
        },
        /** 💡 moitié-moitié : deux mauvaises réponses à enlever */
        half: (q, rand) => shuffle(q.choices.filter(c => c !== q.job), rand).slice(0, 2),
        aiPick(q, level, rand) { const p = level === 'facile' ? 0.45 : level === 'difficile' ? 0.88 : 0.68; return rand() < p ? q.job : pickOne(q.choices.filter(c => c !== q.job), rand); },
    };

    /* ═════ ✍️ Memory des signatures ═════ */
    const sig = {
        /**
         * le paquet : sigs [{sid, pid}] ; kind 'nom' (une signature ↔ le nom) ou 'deux' (deux signatures de la même personne) ;
         * une personne = une paire ; → {pairs, cards: [{i, pair, side: 'a'|'b', pid, sid}]}
         */
        deck(sigs, kind, n, seed) {
            const R = rng(String(seed) + ':signatures'), by = new Map();
            sigs.forEach(s => { const l = by.get(s.pid) || []; l.push(s); by.set(s.pid, l); });
            const persons = shuffle([...by.keys()].filter(pid => (kind === 'deux' ? by.get(pid).length >= 2 : true)), R).slice(0, n), cards = [];
            persons.forEach((pid, k) => {
                const mine = shuffle(by.get(pid), R);
                cards.push({pair: k, side: 'a', pid, sid: mine[0].sid});
                cards.push(kind === 'deux' ? {pair: k, side: 'b', pid, sid: mine[1].sid} : {pair: k, side: 'b', pid, sid: ''});
            });
            return {pairs: persons.length, cards: shuffle(cards, R).map((c, i) => ({...c, i, found: -1}))};
        },
        usable: (sigs, kind) => { const by = new Map(); sigs.forEach(s => by.set(s.pid, (by.get(s.pid) || 0) + 1)); return [...by.values()].filter(v => (kind === 'deux' ? v >= 2 : v >= 1)).length; },
        match: (a, b) => !!a && !!b && a.i !== b.i && a.pair === b.pair,
        /** l'ordinateur retient une carte vue : facile 1 fois sur 3, moyen 2 sur 3, difficile presque toujours */
        remember(mem, card, level, rand) { const p = level === 'facile' ? 0.35 : level === 'difficile' ? 0.95 : 0.65; if (rand() < p) mem[card.i] = card.pair; return mem; },
        /** la prochaine carte que l'ordinateur retourne (open : les cartes déjà retournées ce tour) */
        aiNext(cards, open, mem, rand) {
            const free = cards.filter(c => c.found < 0 && !open.includes(c.i)), known = free.filter(c => mem[c.i] != null);
            if (open.length === 1) { const a = cards[open[0]], twin = known.find(c => mem[c.i] === a.pair); if (twin) return twin.i; const unseen = free.filter(c => mem[c.i] == null); return pickOne(unseen.length ? unseen : free, rand).i; }
            for (const c of known) if (known.some(d => d.i !== c.i && mem[d.i] === mem[c.i])) return c.i;
            const unseen = free.filter(c => mem[c.i] == null); return pickOne(unseen.length ? unseen : free, rand).i;
        },
        /** une signature dessinée (démonstration, noms inventés) : le nom à la plume, penché, avec un paraphe ; v change un peu le trait */
        svg(name, v = 0, seed = '') {
            const R = rng(`${seed}:${name}:${v}`), esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
            const parts = String(name).trim().split(/\s+/), last = (parts.pop() || '').toLocaleLowerCase('fr-FR'), first = parts.join(' ');
            const txt = v % 2 ? `${first.charAt(0)}. ${last.charAt(0).toLocaleUpperCase('fr-FR')}${last.slice(1)}` : `${first} ${last.charAt(0).toLocaleUpperCase('fr-FR')}${last.slice(1)}`;
            const rot = -4 - R() * 6, y0 = 58 + R() * 6, a = 20 + R() * 40, b = 120 + R() * 60, w = 6 + R() * 10;
            const flourish = `M${12 + R() * 10} ${y0} C${a} ${y0 + w}, ${b} ${y0 - w * 1.5}, ${200 + R() * 25} ${y0 - 4} S${150 + R() * 20} ${y0 + 12}, ${170 + R() * 30} ${y0 + 2 + R() * 6}`;
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80" role="img" aria-label="${esc(name)}"><g transform="rotate(${rot.toFixed(1)} 120 40)" fill="none" stroke="#1d2a55" stroke-linecap="round">`
                + `<text x="${(14 + R() * 10).toFixed(1)}" y="${(44 + R() * 4).toFixed(1)}" fill="#1d2a55" stroke="none" font-family="'Segoe Script','Lucida Handwriting','Brush Script MT','Apple Chancery',cursive" font-style="italic" font-size="${(24 + R() * 4).toFixed(1)}" textLength="${(170 + R() * 30).toFixed(0)}" lengthAdjust="spacingAndGlyphs">${esc(txt)}</text>`
                + `<path d="${flourish.replace(/(\d+\.\d+)/g, m => Number(m).toFixed(1))}" stroke-width="${(1.6 + R()).toFixed(1)}"/></g></svg>`;
        },
        /** la démonstration : n personnes inventées, deux signatures dessinées chacune → {persons, sigs: [{sid, pid, svg}]} */
        demo(n = 12, seed = 'demo') {
            const D = demo(), R = rng(String(seed) + ':sigdemo'), seen = new Set(), persons = [];
            for (const p of shuffle(D.persons, R)) { if (seen.has(p.name)) continue; seen.add(p.name); persons.push(p); if (persons.length >= n) break; }
            const sigs = persons.flatMap(p => [0, 1].map(v => ({sid: `d${p.id}-${v}`, pid: p.id, svg: sig.svg(p.name, v, seed)})));
            return {persons, sigs};
        },
    };

    const API = {demo, fold, kin, epoque, metier, sig};
    if (NODE) module.exports = API;
    root.LCNDA_FAMILLE3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
