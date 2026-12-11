/* LCNDA — 🎲 Jeux de la famille (2) : la logique sans écran (testée dans Node, tests/test-jeux-famille2.js) de
 * 🃏 Jeu des 7 familles des ancêtres, 🎱 Loto des ancêtres, 📍 Où est-il né ?, 🖼 Le portrait qui se dévoile,
 * ⚖️ Plus vieux ou plus jeune ? et 🌳 Rebâtir l'arbre (écrans : app-jeu-famille2.js et app-jeu-famille2b.js).
 * Les personnes viennent de LCNDA_JEUX_LOGIQUE.pool (jamais les vivants, les fiches confidentielles ni les fiches « respect ») ;
 * quand l'arbre est trop petit, demo() donne une famille inventée (MAZAUD, LACOMBE, DURAND, VALOMBRE). Rien n'est écrit nulle part.
 * window.LCNDA_FAMILLE2 = {demo, families, sept, loto, geo, portrait, ages, tree}
 */
(function (root) {
    'use strict';
    // lu au moment de servir (et pas au chargement) : si app-jeu-famille-logique.js arrive en retard ou est redemandé, ce fichier ne casse pas
    const L = () => (typeof module !== 'undefined' && module.exports ? require('./app-jeu-famille-logique.js') : root.LCNDA_JEUX_LOGIQUE);
    const rng = (...a) => L().rng(...a), shuffle = (...a) => L().shuffle(...a);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR').trim();
    const pickOne = (list, rand) => list[Math.floor(rand() * list.length)];

    /* ═════ La famille de démonstration (noms inventés) ═════ */
    const TOWNS = [['Tulle', 45.267, 1.771], ['Ussel', 45.548, 2.309], ['Brive-la-Gaillarde', 45.159, 1.533], ['Aurillac', 44.926, 2.44], ['Limoges', 45.833, 1.262],
        ['Clermont-Ferrand', 45.778, 3.087], ['Périgueux', 45.184, 0.721], ['Cahors', 44.448, 1.441], ['Rodez', 44.351, 2.575], ['Guéret', 46.171, 1.871],
        ['Figeac', 44.609, 2.032], ['Sarlat-la-Canéda', 44.89, 1.216], ['Égletons', 45.406, 2.047], ['Meymac', 45.535, 2.146], ['Argentat', 45.093, 1.938], ['Uzerche', 45.425, 1.564]];
    const SURN = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
    const MEN = ['Jean', 'Pierre', 'Louis', 'Antoine', 'François', 'Joseph', 'Léonard', 'Martial', 'Étienne', 'Baptiste', 'Henri', 'Jacques', 'Guillaume', 'Michel', 'Paul', 'Émile'];
    const WOMEN = ['Marie', 'Jeanne', 'Anne', 'Catherine', 'Marguerite', 'Françoise', 'Louise', 'Rose', 'Julie', 'Antoinette', 'Élise', 'Madeleine', 'Léonie', 'Berthe', 'Thérèse', 'Hélène'];
    const JOBS = ['laboureur', 'tisserand', 'meunier', 'forgeron', 'cultivatrice', 'couturière', 'sabotier', 'instituteur', 'aubergiste', 'charpentier'];
    /** une famille inventée sur 5 générations (Sosa 1 à 31) et les frères et sœurs : au format de LCNDA_JEUX_LOGIQUE.pool */
    function demo() {
        const R = rng('famille-demo'), persons = [], families = [], sosa = {}, places = {};
        TOWNS.forEach(([n, lat, lon]) => { places[n] = {lat, lon}; });
        let id = 0, fid = 0;
        const make = (g, last, by, extra = {}) => {
            const life = 35 + Math.floor(R() * 55), town = pickOne(TOWNS, R)[0], first = pickOne(g === 'm' ? MEN : WOMEN, R);
            const p = {id: -(++id), first, last, name: `${first} ${last}`, g, photo: '', job: R() < 0.6 ? pickOne(JOBS, R) : '', by, bdate: {y: by, m: 1 + Math.floor(R() * 12), d: 1 + Math.floor(R() * 28)}, btown: town,
                dy: by + life, ddate: {y: by + life, m: 0, d: 0}, dtown: R() < 0.6 ? town : pickOne(TOWNS, R)[0], sosa: 0, gen: -1, side: '', homes: [], demo: true, ...extra};
            persons.push(p); return p;
        };
        const byS = {};
        // les ancêtres directs : le père porte le nom de son père, la mère celui de sa famille
        for (let n = 31; n >= 1; n--) {
            const gen = Math.floor(Math.log2(n)), male = n === 1 ? true : n % 2 === 0;
            const by = 1925 - gen * 29 - Math.floor(R() * 8);
            const p = make(male ? 'm' : 'f', SURN[Math.floor((n - 1) / 2) % 4], by, {sosa: n, gen, side: n < 2 ? '' : n < 3 * 2 ** (gen - 1) ? 'pere' : 'mere'});
            byS[n] = p; sosa[p.id] = n;
        }
        // le nom du père = le nom de l'enfant (Sosa pair) : on recopie de bas en haut
        for (let n = 2; n <= 31; n++) if (n % 2 === 0) { byS[n].last = byS[n / 2].last; byS[n].name = `${byS[n].first} ${byS[n].last}`; }
        for (let n = 1; n <= 15; n++) {
            const dad = byS[2 * n], mom = byS[2 * n + 1], kids = [byS[n].id], more = 1 + Math.floor(R() * 3);
            for (let k = 0; k < more; k++) { const g = R() < 0.5 ? 'm' : 'f'; kids.push(make(g, dad.last, byS[n].by + (k + 1) * 2 - Math.floor(R() * 5)).id); }
            families.push({id: -(++fid), a: dad.id, b: mom.id, c: kids, marr: null});
        }
        persons.forEach(p => { if (p.g === 'f' && p.job === 'laboureur') p.job = 'cultivatrice'; });
        return {persons, families, sosa, places, demo: true};
    }

    /* ═════ Les familles (un couple et ses enfants) : la même sélection que « 👪 parents / enfants : 7 familles de l'arbre » des dominos ═════ */
    /** people : les personnes jouables (pool) ; families : [{a, b, c}] ; → [{label, last, members: [{...p, role: 'p'|'e'}]}] (au plus max membres) */
    function families(people, fams, seed, n = 7, max = 6) {
        const by = new Map(people.filter(p => p && p.first).map(p => [p.id, p]));
        const list = (fams || []).map(f => { const par = [f.a, f.b].map(x => by.get(x)).filter(Boolean), kids = (f.c || []).map(x => by.get(x)).filter(Boolean); return par.length && kids.length ? {par, kids} : null; }).filter(Boolean);
        return shuffle(list, rng(String(seed) + ':familles')).slice(0, n).map(({par, kids}) => ({label: par.map(p => p.first).join(' & '), last: String(par[0].last || '').toLocaleUpperCase('fr-FR'),
            members: [...par.map(p => ({...p, role: 'p'})), ...kids.map(p => ({...p, role: 'e'}))].slice(0, max)}));
    }

    /* ═════ 🃏 Le jeu des 7 familles ═════
     * Une carte = f * 10 + m (famille f, membre m). À son tour, on demande à un autre joueur une carte qui manque d'une famille dont on a
     * déjà une carte. Il l'a : il la donne, on rejoue. Sinon « Pioche ! » : si on tire la carte demandée (« Bonne pioche »), on rejoue,
     * sinon la main passe. Une famille complète est posée devant soi. Celui qui a le plus de familles gagne. */
    const sept = {
        card: (f, m) => f * 10 + m, fam: c => Math.floor(c / 10), mem: c => c % 10,
        create(sizes, n, rand, hand = 0) {
            const deck = shuffle(sizes.flatMap((sz, f) => Array.from({length: sz}, (_, m) => f * 10 + m)), rand);
            const per = hand || Math.max(3, Math.min(7, Math.floor(deck.length / (n + 1))));
            const s = {sizes: sizes.slice(), hands: Array.from({length: n}, () => []), pile: [], done: Array.from({length: n}, () => []), turn: 0, log: [], known: Array.from({length: n}, () => ({})), over: false, winners: []};
            for (let i = 0; i < per; i++) for (let p = 0; p < n; p++) if (deck.length) s.hands[p].push(deck.pop());
            s.pile = deck;
            for (let p = 0; p < n; p++) sept.lay(s, p);
            sept.settle(s);
            return s;
        },
        sort(s) { s.hands.forEach(h => h.sort((a, b) => a - b)); },
        /** les familles complètes d'une main sont posées */
        lay(s, p) {
            const out = [];
            s.sizes.forEach((sz, f) => { const mine = s.hands[p].filter(c => sept.fam(c) === f); if (sz && mine.length === sz) { s.hands[p] = s.hands[p].filter(c => sept.fam(c) !== f); s.done[p].push(f); out.push(f); s.known.forEach(k => { delete k[f]; }); } });
            sept.sort(s); return out;
        },
        /** un joueur sans carte pioche (ou passe) ; la partie finit quand toutes les familles sont posées */
        settle(s) {
            const total = s.sizes.length, n = s.hands.length;
            for (let k = 0; k <= n; k++) {
                if (s.done.flat().length >= total || s.hands.every(h => !h.length) && !s.pile.length) break;
                const p = s.turn;
                if (s.hands[p].length) break;
                if (s.pile.length) { s.hands[p].push(s.pile.pop()); s.log.push({p, kind: 'refill'}); sept.lay(s, p); if (s.hands[p].length) break; continue; }
                s.turn = (p + 1) % n;
            }
            if (s.done.flat().length >= total || (s.hands.every(h => !h.length) && !s.pile.length)) {
                s.over = true; const best = Math.max(...s.done.map(d => d.length)); s.winners = s.done.map((d, i) => (d.length === best ? i : -1)).filter(i => i >= 0);
            }
        },
        /** les demandes permises au joueur p : [{to, c}] */
        asks(s, p) {
            const out = [], n = s.hands.length, fams = [...new Set(s.hands[p].map(sept.fam))];
            const others = Array.from({length: n - 1}, (_, d) => (p + d + 1) % n).filter(to => s.hands[to].length);
            // personne d'autre n'a de carte : on demande à la pioche (to = -1)
            const targets = others.length ? others : s.pile.length ? [-1] : [];
            fams.forEach(f => { for (let m = 0; m < s.sizes[f]; m++) { const c = f * 10 + m; if (!s.hands[p].includes(c)) targets.forEach(to => out.push({to, c})); } });
            return out;
        },
        /** p demande la carte c à to → {got, drew, lucky, laid: [familles posées], next} */
        ask(s, p, to, c) {
            if (s.over || s.turn !== p || !sept.asks(s, p).some(a => a.to === to && a.c === c)) return null;
            const f = sept.fam(c); s.known[p][f] = 1;
            const r = {p, to, c, got: false, drew: null, lucky: false, laid: []};
            const i = to >= 0 ? s.hands[to].indexOf(c) : -1;
            if (i >= 0) { s.hands[to].splice(i, 1); s.hands[p].push(c); r.got = true; if (!s.hands[to].some(x => sept.fam(x) === f)) delete s.known[to][f]; }
            else if (s.pile.length) { r.drew = s.pile.pop(); s.hands[p].push(r.drew); r.lucky = r.drew === c; }
            r.laid = sept.lay(s, p);
            if (!r.got && !r.lucky) s.turn = (p + 1) % s.hands.length;
            s.log.push({kind: 'ask', ...r}); if (s.log.length > 60) s.log.splice(0, s.log.length - 60);
            sept.settle(s); r.next = s.turn;
            return r;
        },
        /** l'ordinateur : facile au hasard ; moyen la famille dont il a le plus de cartes ; difficile se souvient de qui a demandé quoi */
        ai(s, p, level = 'moyen', rand = Math.random) {
            const list = sept.asks(s, p); if (!list.length) return null;
            if (level === 'facile') return pickOne(list, rand);
            const have = f => s.hands[p].filter(c => sept.fam(c) === f).length;
            const score = a => { const f = sept.fam(a.c); let v = have(f) * 2 + rand(); if (level === 'difficile' && s.known[a.to]?.[f]) v += 10; return v; };
            return list.reduce((b, a) => (score(a) > score(b) ? a : b));
        },
    };

    /* ═════ 🎱 Le loto ═════ (la forme des grilles suit le trésor « 🎱 Le loto des prénoms ») */
    const loto = {
        /** les cases possibles : prénoms (sans doublon), portraits (une personne = une case) ou années de naissance */
        items(people, kind) {
            const m = new Map();
            people.forEach(p => {
                let k = '', label = '';
                if (kind === 'portrait') { if (!p.photo) return; k = 'p' + p.id; label = p.first || p.name; }
                else if (kind === 'annee') { if (!p.by) return; k = 'y' + p.by; label = String(p.by); }
                else { const f = String(p.first || '').trim().split(/\s+/)[0]; if (f.length < 2) return; k = 'n' + fold(f); label = f; }
                const x = m.get(k) || {k, label, ids: []}; x.ids.push(p.id); m.set(k, x);
            });
            return [...m.values()].sort((a, b) => a.label.localeCompare(b.label, 'fr'));
        },
        shape: n => (n >= 24 ? [3, 5] : n >= 18 ? [3, 4] : n >= 12 ? [3, 3] : n >= 8 ? [2, 3] : null),
        /** count cartons tous différents (une même graine donne les mêmes) : [[k…]] */
        cards(items, count, seed) {
            const shape = loto.shape(items.length); if (!shape) return {shape: null, cards: []};
            const k = shape[0] * shape[1], seen = new Set(), cards = [], R = rng(String(seed) + ':cartons');
            for (let i = 0; cards.length < count && i < count * 60; i++) {
                const pick = shuffle(items.map(x => x.k), R).slice(0, k), sig = [...pick].sort().join(','); if (seen.has(sig)) continue; seen.add(sig); cards.push(pick);
            }
            return {shape, cards};
        },
        order: (items, seed) => shuffle(items.map(x => x.k), rng(String(seed) + ':tirage')),
        /** les lignes complètes (quines) et le carton plein ; marks : les cases cochées (sinon : tout ce qui est tiré) */
        check(card, shape, drawn, marks = null) {
            const on = new Set(drawn), ok = k => on.has(k) && (!marks || marks.includes(k)), rows = [];
            for (let r = 0; r < shape[0]; r++) if (card.slice(r * shape[1], (r + 1) * shape[1]).every(ok)) rows.push(r);
            return {rows, full: card.every(ok), marked: card.filter(ok).length};
        },
        /** l'ordinateur coche : facile oublie une case sur 4, moyen une sur 10 (il la rattrape au tirage suivant), difficile jamais */
        aiMarks(card, drawn, marks, level, rand) {
            const miss = level === 'facile' ? 0.25 : level === 'moyen' ? 0.1 : 0, last = drawn[drawn.length - 1], out = marks.slice();
            card.forEach(k => { if (!drawn.includes(k) || out.includes(k)) return; if (k === last && rand() < miss) return; out.push(k); });
            return out;
        },
    };

    /* ═════ 📍 Où est-il né ? ═════ (Mercator des tuiles, 256 px) */
    const geo = {
        x: (lon, z) => (lon + 180) / 360 * 256 * 2 ** z,
        y: (lat, z) => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; },
        lon: (x, z) => x / (256 * 2 ** z) * 360 - 180,
        lat: (y, z) => { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))); },
        km(a, b) { const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); },
        /** 1000 points sur le lieu, 607 à 50 km, 368 à 100 km, presque rien au-delà de 400 km */
        points: km => Math.max(0, Math.round(1000 * Math.exp(-km / 100))),
        /** le zoom et le centre qui montrent tous les lieux dans w × h */
        fit(pts, w, h) {
            if (!pts.length) return {lat: 46.6, lon: 2.4, z: 5};
            const lats = pts.map(p => p.lat), lons = pts.map(p => p.lon), c = {lat: (Math.min(...lats) + Math.max(...lats)) / 2, lon: (Math.min(...lons) + Math.max(...lons)) / 2};
            let z = 11; while (z > 3 && (geo.x(Math.max(...lons), z) - geo.x(Math.min(...lons), z) > w * 0.7 || geo.y(Math.min(...lats), z) - geo.y(Math.max(...lats), z) > h * 0.7)) z--;
            return {...c, z: Math.min(z, 8)};
        },
        /** la réponse de l'ordinateur : à quelques dizaines de kilomètres selon son niveau */
        aiGuess(t, level, rand) { const km = (level === 'facile' ? 160 : level === 'difficile' ? 20 : 65) * (0.3 + rand() * 1.1), a = rand() * Math.PI * 2;
            return {lat: t.lat + km / 111 * Math.cos(a), lon: t.lon + km / (111 * Math.cos(t.lat * Math.PI / 180)) * Math.sin(a)}; },
        /** n personnes dont on connaît le lieu de naissance (coords : {id: {lat, lon, place}}), des lieux variés d'abord */
        rounds(people, coords, n, seed) {
            const R = rng(String(seed) + ':lieux'), list = shuffle(people.filter(p => coords[p.id]), R), out = [], used = new Set();
            for (const p of list) { const k = coords[p.id].place; if (used.has(k)) continue; used.add(k); out.push(p.id); if (out.length >= n) break; }
            for (const p of list) { if (out.length >= n) break; if (!out.includes(p.id)) out.push(p.id); }
            return out;
        },
    };

    /* ═════ 🖼 Le portrait qui se dévoile ═════ */
    const portrait = {
        STEPS: [40, 26, 16, 10, 6, 3], // la taille des carrés (en % de 200 px) : de très flou à presque net, puis net
        points: step => Math.max(1, 6 - step), // trouvé au 1er dévoilement : 6 points … au dernier : 1
        /** les questions : une personne, et 4 noms (le bon + 3 autres, du même sexe si possible) ; photo d'abord (mode 'photo' / 'texte' / 'auto') */
        questions(people, n, seed, mode = 'auto') {
            const R = rng(String(seed) + ':portraits'), named = people.filter(p => p.first && p.name);
            const uniq = new Map(); named.forEach(p => { if (!uniq.has(fold(p.name))) uniq.set(fold(p.name), p); });
            const pool = [...uniq.values()];
            if (pool.length < 4) return [];
            const withPhoto = shuffle(pool.filter(p => p.photo), R), withText = shuffle(pool.filter(p => portrait.clues(p).length >= 2), R);
            const order = mode === 'photo' ? withPhoto : mode === 'texte' ? withText : [...withPhoto, ...withText.filter(p => !p.photo)];
            return order.slice(0, n).map(p => {
                const same = shuffle(pool.filter(q => q.id !== p.id && q.g === p.g), R), other = shuffle(pool.filter(q => q.id !== p.id && q.g !== p.g), R);
                const opts = shuffle([p, ...[...same, ...other].slice(0, 3)], R);
                return {id: p.id, photo: mode !== 'texte' && !!p.photo, opts: opts.map(q => q.id)};
            });
        },
        /** les indices écrits, du plus vague au plus précis : [{k, v}] */
        clues(p) {
            const out = [];
            if (p.by) out.push({k: 'siecle', v: Math.floor((p.by - 1) / 100) + 1});
            if (p.job) out.push({k: 'job', v: p.job});
            if (p.btown) out.push({k: 'btown', v: p.btown});
            if (p.by) out.push({k: 'by', v: p.by});
            if (p.by && p.dy && p.dy >= p.by) out.push({k: 'age', v: p.dy - p.by});
            if (p.dtown && p.dtown !== p.btown) out.push({k: 'dtown', v: p.dtown});
            if (p.last) out.push({k: 'lettre', v: fold(p.last).charAt(0).toUpperCase()});
            return out;
        },
        /** l'ordinateur répond-il juste, et à quel dévoilement ? */
        aiAnswer(q, level, rand) { const step = level === 'facile' ? 3 + Math.floor(rand() * 3) : level === 'difficile' ? 1 + Math.floor(rand() * 2) : 2 + Math.floor(rand() * 3);
            const right = rand() < (level === 'facile' ? 0.55 : level === 'difficile' ? 0.9 : 0.72);
            return {step: Math.min(5, step), id: right ? q.id : pickOne(q.opts.filter(x => x !== q.id), rand)}; },
    };

    /* ═════ ⚖️ Plus vieux ou plus jeune ? ═════ (la règle du trésor « ⚖️ Plus vieux ou plus jeune ? ») */
    const ages = {
        /** 'vie' : l'âge au décès ; 'ne' : l'année de naissance (le plus petit est né le premier) */
        val: (p, mode) => (mode === 'ne' ? p.by : p.dy - p.by),
        ok: (p, mode) => !!p.by && (mode === 'ne' || (!!p.dy && p.dy - p.by >= 0 && p.dy - p.by <= 115)),
        /** n paires de valeurs différentes, une personne revient au plus deux fois */
        pairs(people, n, seed, mode) {
            const R = rng(String(seed) + ':ages'), list = people.filter(p => ages.ok(p, mode)), out = [], used = new Map();
            if (list.length < 2) return [];
            for (let t = 0; out.length < n && t < n * 40; t++) {
                const a = pickOne(list, R), b = pickOne(list, R);
                if (a.id === b.id || ages.val(a, mode) === ages.val(b, mode) || (used.get(a.id) || 0) > 1 || (used.get(b.id) || 0) > 1) continue;
                if (out.some(([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id))) continue;
                used.set(a.id, (used.get(a.id) || 0) + 1); used.set(b.id, (used.get(b.id) || 0) + 1); out.push([a.id, b.id]);
            }
            return out;
        },
        /** la bonne réponse : 0 (le premier) ou 1 */
        answer: (a, b, mode) => (mode === 'ne' ? (a.by < b.by ? 0 : 1) : (ages.val(a, mode) > ages.val(b, mode) ? 0 : 1)),
        aiPick(a, b, mode, level, rand) { const good = ages.answer(a, b, mode), gap = Math.abs(ages.val(a, mode) - ages.val(b, mode));
            const p = level === 'facile' ? 0.55 : level === 'difficile' ? 0.92 : 0.72, easier = Math.min(0.15, gap / 200);
            return rand() < p + easier ? good : 1 - good; },
    };

    /* ═════ 🌳 Rebâtir l'arbre ═════ (les cases : 1 = la personne du bas, 2 son père, 3 sa mère, 4…7 les grands-parents, 8…15 les arrière-grands-parents) */
    const tree = {
        /** l'enfant → {f, m} d'après les unions (le conjoint « homme » est le père ; sinon a = père, b = mère) */
        parents(fams, sex = {}) {
            const out = new Map();
            (fams || []).forEach(f => { let fa = f.a || 0, mo = f.b || 0; if (sex[fa] === 'f' || sex[mo] === 'm') [fa, mo] = [mo, fa]; (f.c || []).forEach(c => { if (!out.has(c)) out.set(c, {f: fa, m: mo}); }); });
            return out;
        },
        /** les cases d'un arbre de gens générations au-dessus de rootId : {n: id} (seulement les personnes jouables) */
        slots(rootId, par, ok, gens) {
            const out = {}, all = {1: rootId}, max = 2 ** gens;
            for (let n = 1; n < max; n++) { const id = all[n]; if (!id) continue; if (ok.has(id)) out[n] = id; const pp = par.get(id); if (pp && 2 * n < max) { all[2 * n] = pp.f; all[2 * n + 1] = pp.m; } }
            // une case est jouable seulement si la personne est montrable ; les autres (vivants, confidentiels) restent cachées
            Object.keys(all).forEach(n => { if (all[n] && !ok.has(all[n])) out[n] = 0; });
            return out;
        },
        /** la personne du bas : celle qui a le plus d'ancêtres jouables (au moins min), tirée au hasard parmi les meilleures */
        chooseRoot(people, par, gens, seed, min = 4) {
            const ok = new Set(people.map(p => p.id)), R = rng(String(seed) + ':arbre');
            const scored = people.map(p => ({id: p.id, n: Object.values(tree.slots(p.id, par, ok, gens)).filter(Boolean).length})).filter(x => x.n >= min);
            if (!scored.length) return 0;
            const best = Math.max(...scored.map(x => x.n)), top = scored.filter(x => x.n >= Math.max(min, best - 2));
            return pickOne(top, R).id;
        },
        /** la partie : la personne du bas est posée, les autres sont mélangées dans la réserve */
        create(slots, seed) {
            const ids = Object.entries(slots).filter(([n, id]) => id && Number(n) > 1).map(([, id]) => id);
            return {slots, place: {1: slots[1]}, tray: shuffle(ids, rng(String(seed) + ':reserve')), checks: 0, hints: 0, moves: 0, marks: {}, over: false};
        },
        /** poser la personne id dans la case n (ou la remettre dans la réserve : n = 0) ; la case occupée renvoie son occupant à la réserve */
        put(s, id, n) {
            if (s.over || !id) return false;
            n = Number(n);
            if (n && (!(n in s.slots) || !s.slots[n] || n === 1)) return false;
            const from = Object.keys(s.place).find(k => s.place[k] === id);
            if (from === '1') return false;
            if (from) delete s.place[from]; else s.tray = s.tray.filter(x => x !== id);
            if (n) { const old = s.place[n]; if (old) { if (from) s.place[from] = old; else s.tray.push(old); } s.place[n] = id; delete s.marks[n]; if (from) delete s.marks[from]; }
            else s.tray.push(id);
            s.moves++; return true;
        },
        /** ✓ vérifier : chaque case posée est juste ou fausse ; la partie est finie quand tout est juste */
        check(s) {
            s.checks++; s.marks = {};
            Object.keys(s.place).forEach(n => { if (n !== '1') s.marks[n] = s.place[n] === s.slots[n] ? 'ok' : 'ko'; });
            s.over = tree.solved(s); return s.marks;
        },
        solved: s => Object.entries(s.slots).every(([n, id]) => !id || s.place[n] === id),
        /** 💡 un indice : la première case vide ou fausse, et la bonne personne → {n, id} */
        hint(s) { const n = Object.keys(s.slots).map(Number).sort((a, b) => a - b).find(k => s.slots[k] && s.place[k] !== s.slots[k]); return n ? {n, id: s.slots[n]} : null; },
        gen: n => Math.floor(Math.log2(n)),
    };

    const API = {demo, fold, families, sept, loto, geo, portrait, ages, tree, TOWNS};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_FAMILLE2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
