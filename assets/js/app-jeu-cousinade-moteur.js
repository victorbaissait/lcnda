/* LCNDA — 🎲 Jeux de la cousinade : la logique sans écran (testée dans Node, tests/test-jeux-cousinade.js) de
 * 📱 Le quiz de la cousinade sur les téléphones et 📖 Le dictionnaire des vieux mots (écrans : app-jeu-cousinade.js ; la salle des
 * téléphones : electron/jeu-cousinade-salle.js ; la page du téléphone : app-jeu-cousinade-telephone.js).
 *  - Les personnes viennent de LCNDA_JEUX_LOGIQUE.pool (jamais les vivants, les fiches confidentielles ni les fiches « respect ») ;
 *    les liens de parenté de LCNDA_FAMILLE3.kin (le même calcul que « 🧬 Quel lien de parenté ? ») ; quand l'arbre est trop petit,
 *    la famille de démonstration de LCNDA_FAMILLE2.demo() (MAZAUD, LACOMBE, DURAND, VALOMBRE). Rien n'est écrit nulle part.
 *  - Les questions reprennent les sortes du trésor « 📺 Le quiz du repas » (heritage-tresors-jeux.js : année et lieu de naissance,
 *    métier, époux, parent, enfants, âge, le premier né), refaites ici sans écran pour tourner dans Node et sans le trésor chargé.
 *  - Les vieux mots : le dictionnaire de 📜 l'Aide à la lecture (LCNDA_AIDE_LECTURE, mots « vieux », le même que le trésor
 *    « 📜 Les vieux mots des actes ») et, au choix, les métiers anciens (assets/data/metiers-anciens.json).
 * window.LCNDA_COUSINADE = {quiz, dico, rank}
 */
(function (root) {
    'use strict';
    const NODE = typeof module !== 'undefined' && module.exports;
    const L = () => (NODE ? require('./app-jeu-famille-logique.js') : root.LCNDA_JEUX_LOGIQUE);
    const F3 = () => (NODE ? require('./app-jeu-famille3-moteur.js') : root.LCNDA_FAMILLE3);
    const i18n = (s, v) => { const I = typeof window !== 'undefined' && window.LCNDA_I18N; return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const rng = (...a) => L().rng(...a), shuffle = (...a) => L().shuffle(...a);
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
    const pickOne = (list, R) => list[Math.floor(R() * list.length)];
    const gx = (p, m, f, v) => i18n(p && p.g === 'f' ? f : m, v);

    /* ═════ 📱 Le quiz ═════ */
    /** les sortes de questions (cochées au départ : toutes) */
    const KINDS = [['dates', '📅 Les dates'], ['lieux', '📍 Les lieux'], ['metiers', '🛠 Les métiers'], ['liens', '🧬 Les liens de parenté'], ['familles', '💍 Époux, parents, enfants']];
    /** 4 réponses : la bonne et des voisines tirées de pool (sans doublon) → {options, answer} ou null */
    function opts(good, pool, R, k = 4) {
        const seen = new Set([fold(good)]), others = [];
        for (const x of shuffle(pool, R)) { const f = fold(x); if (!f || seen.has(f)) continue; seen.add(f); others.push(x); if (others.length >= k - 1) break; }
        if (!others.length) return null;
        const all = shuffle([good, ...others], R);
        return {options: all.map(String), answer: all.indexOf(good)};
    }
    const near = (v, R, spread, min = 1) => { const s = new Set([v]); for (let t = 0; s.size < 4 && t < 60; t++) s.add(Math.max(min, v + (Math.floor(R() * spread) + 2) * (R() < 0.5 ? -1 : 1))); return [...s]; };
    /**
     * Des questions tirées de l'arbre. people : LCNDA_JEUX_LOGIQUE.pool (déjà sans les vivants ni les fiches confidentielles) ;
     * families : celles de mode_simple_data ({a, b, c, marr}) — une union n'est prise que si les deux époux sont jouables.
     * o : {n, seed, kinds: ['dates', …]} → [{kind, q, options, answer, why}]
     */
    function questions(people, families, o = {}) {
        const n = Math.max(1, Math.min(100, Number(o.n) || 12)), R = rng(String(o.seed ?? 'x') + ':cousinade');
        const kinds = (Array.isArray(o.kinds) && o.kinds.length ? o.kinds : KINDS.map(k => k[0])).filter(k => KINDS.some(x => x[0] === k));
        const ok = new Map((people || []).map(p => [p.id, p]));
        const ppl = [...ok.values()].filter(p => p.first || p.last);
        const fams = (families || []).filter(f => f && (!f.a || ok.has(f.a)) && (!f.b || ok.has(f.b)));
        const towns = [...new Set(ppl.flatMap(p => [p.btown, p.dtown, ...(p.homes || [])]).filter(Boolean))];
        const jobs = [...new Set(ppl.map(p => String(p.job || '').trim()).filter(Boolean))];
        const kids = new Map(); fams.forEach(f => (f.c || []).forEach(c => [f.a, f.b].forEach(x => { if (!x) return; const l = kids.get(x) || new Set(); l.add(c); kids.set(x, l); })));
        const parentsOf = new Map(); fams.forEach(f => (f.c || []).forEach(c => { if (ok.has(c)) parentsOf.set(c, [f.a, f.b].filter(x => x && ok.has(x))); }));
        const name = p => p.name;
        const makers = {
            dates: [
                () => { const p = pickOne(ppl.filter(x => x.by), R); if (!p) return null; const r = opts(p.by, near(p.by, R, 25), R); return r && {q: gx(p, 'En quelle année est né {name} ?', 'En quelle année est née {name} ?', {name: name(p)}), ...r, why: gx(p, '{name} est né en {y}.', '{name} est née en {y}.', {name: name(p), y: String(p.by)})}; },
                () => { const p = pickOne(ppl.filter(x => x.by && x.dy && x.dy - x.by > 3 && x.dy - x.by < 110), R); if (!p) return null; const a = p.dy - p.by, r = opts(a, near(a, R, 14), R); return r && {q: gx(p, 'À quel âge environ est mort {name} ?', 'À quel âge environ est morte {name} ?', {name: name(p)}), ...r, why: i18n('{name} : {a} – {b}.', {name: name(p), a: String(p.by), b: String(p.dy)})}; },
                () => { const two = shuffle(ppl.filter(x => x.by), R).slice(0, 2); if (two.length < 2 || two[0].by === two[1].by) return null; const old = two[0].by < two[1].by ? two[0] : two[1];
                    return {q: i18n('Qui est né le premier ?'), options: two.map(name), answer: two.indexOf(old), why: `${name(two[0])} : ${two[0].by} · ${name(two[1])} : ${two[1].by}`}; },
            ],
            lieux: [
                () => { const p = pickOne(ppl.filter(x => x.btown), R); if (!p || towns.length < 2) return null; const r = opts(p.btown, towns, R); return r && {q: gx(p, 'Où est né {name} ?', 'Où est née {name} ?', {name: name(p)}), ...r, why: gx(p, '{name} est né à {place}.', '{name} est née à {place}.', {name: name(p), place: p.btown})}; },
                () => { const p = pickOne(ppl.filter(x => x.dtown), R); if (!p || towns.length < 2) return null; const r = opts(p.dtown, towns, R); return r && {q: gx(p, 'Où est mort {name} ?', 'Où est morte {name} ?', {name: name(p)}), ...r, why: gx(p, '{name} est mort à {place}.', '{name} est morte à {place}.', {name: name(p), place: p.dtown})}; },
            ],
            metiers: [
                () => { const p = pickOne(ppl.filter(x => x.job), R); if (!p || jobs.length < 2) return null; const r = opts(String(p.job).trim(), jobs, R); return r && {q: i18n('Quel était le métier de {name} ?', {name: name(p)}), ...r, why: i18n('{name} était {occ}.', {name: name(p), occ: p.job})}; },
            ],
            liens: [
                () => { const K = F3()?.kin; if (!K) return null; const one = K.questions(ppl, fams, 1, String(o.seed ?? 'x') + ':' + Math.floor(R() * 1e9))[0]; if (!one) return null;
                    const a = ok.get(one.a), b = ok.get(one.b); if (!a || !b) return null;
                    const ch = one.choices.map(t => i18n(t)), good = i18n(one.term);
                    return {q: i18n('Qu’est {b} pour {a} ?', {a: name(a), b: name(b)}), options: ch, answer: ch.indexOf(good), why: i18n('{b} est {term} de {a}.', {a: name(a), b: name(b), term: good})}; },
            ],
            familles: [
                () => { const f = pickOne(fams.filter(x => x.a && x.b), R); if (!f) return null; const a = ok.get(f.a), b = ok.get(f.b); const pool = ppl.filter(x => x.g === b.g && x.id !== a.id && x.id !== b.id).map(name);
                    const r = opts(name(b), pool, R); return r && {q: i18n('Qui a épousé {name} ?', {name: name(a)}), ...r, why: i18n('{a} et {b} se sont mariés.', {a: name(a), b: name(b)})}; },
                () => { const p = pickOne(ppl.filter(x => (parentsOf.get(x.id) || []).length), R); if (!p) return null; const par = ok.get(pickOne(parentsOf.get(p.id), R));
                    const pool = ppl.filter(x => x.g === par.g && x.id !== p.id && x.id !== par.id).map(name); const r = opts(name(par), pool, R);
                    return r && {q: gx(par, 'Qui est le père de {name} ?', 'Qui est la mère de {name} ?', {name: name(p)}), ...r, why: gx(p, '{name} est le fils de {parent}.', '{name} est la fille de {parent}.', {name: name(p), parent: name(par)})}; },
                () => { const p = pickOne(ppl.filter(x => (kids.get(x.id) || new Set()).size), R); if (!p) return null; const k = kids.get(p.id).size, r = opts(k, near(k, R, 5, 0), R);
                    return r && {q: i18n('Combien d’enfants a eus {name} ?', {name: name(p)}), ...r, why: i18n('{name} : {n} enfant(s) dans l’arbre.', {name: name(p), n: String(k)})}; },
            ],
        };
        const list = kinds.flatMap(k => makers[k].map(m => [k, m]));
        const out = [], seen = new Set();
        for (let t = 0; out.length < n && t < n * 40 && list.length; t++) {
            const [kind, make] = list[Math.floor(R() * list.length)];
            const q = make();
            if (!q || !q.options || q.options.length < 2 || q.answer < 0 || seen.has(q.q)) continue;
            seen.add(q.q); out.push({kind, ...q});
        }
        return out;
    }
    /**
     * « 📝 Mes questions » : une question par ligne, « La question ? | la bonne réponse | une autre | une autre » (2 à 6 réponses,
     * la bonne d'abord, mélangées ensuite). → {list: [{kind: 'perso', q, options, answer}], errors: [{line, why}]}
     */
    function parseCustom(text, seed = 'x') {
        const R = rng(String(seed) + ':perso'), list = [], errors = [];
        String(text || '').split(/\r?\n/).slice(0, 200).forEach((raw, i) => {
            const line = raw.trim(); if (!line || line.startsWith('#')) return;
            const parts = line.split('|').map(s => s.replace(/\s+/g, ' ').trim());
            const q = parts[0].slice(0, 300), ans = parts.slice(1).filter(Boolean).map(s => s.slice(0, 200));
            if (!q) return errors.push({line: i + 1, why: i18n('La question manque.')});
            if (ans.length < 2) return errors.push({line: i + 1, why: i18n('Il faut la bonne réponse et au moins une autre, séparées par « | ».')});
            if (ans.length > 6) return errors.push({line: i + 1, why: i18n('6 réponses au plus.')});
            if (new Set(ans.map(fold)).size !== ans.length) return errors.push({line: i + 1, why: i18n('Deux réponses sont pareilles.')});
            const all = shuffle(ans, R);
            list.push({kind: 'perso', q, options: all, answer: all.indexOf(ans[0])});
        });
        return {list, errors};
    }
    /** les points d'une bonne réponse : 100, et jusqu'à 100 de plus pour la rapidité ; une mauvaise : 0 */
    const points = (good, ms, limitMs) => (good ? 100 + (limitMs > 0 ? Math.max(0, Math.round(100 * (1 - Math.min(1, Math.max(0, ms) / limitMs)))) : 50) : 0);
    /** le mélange final : les questions de l'arbre et les miennes, alternées ; seulement les miennes si demandé */
    function mix(tree, mine, onlyMine, seed = 'x') {
        if (onlyMine) return mine.slice();
        const R = rng(String(seed) + ':mix'), out = [], a = tree.slice(), b = mine.slice();
        while (a.length || b.length) { const takeMine = b.length && (!a.length || R() < b.length / (a.length + b.length)); out.push(takeMine ? b.shift() : a.shift()); }
        return out;
    }

    /* ═════ 📖 Le dictionnaire des vieux mots ═════ */
    /**
     * Les mots du jeu : [{w, d, k}] (k : 'vieux' | 'metier'). aide : LCNDA_AIDE_LECTURE (ses mots « vieux ») ; metiers : la liste
     * {name, desc} de metiers-anciens.json ; which : 'vieux' | 'metiers' | 'tous'. Les mots trop transparents (le mot dans sa
     * définition) et les définitions trop courtes sont écartés.
     */
    function words(aide, metiers, which = 'vieux') {
        const out = [], seen = new Set(), allemand = /^(de|lb)$/.test((typeof window !== 'undefined' ? window : globalThis).LCNDA_I18N?.lang || ''); // un nom allemand garde sa majuscule
        const add = (w, d, k) => {
            w = String(w || '').trim(); d = String(d || '').trim().replace(/\s*\.$/, '');
            if (w.length < 3 || d.length < 12 || d.length > 160) return;
            const fw = fold(w); if (!fw || seen.has(fw)) return;
            if (fold(d).split(' ').some(x => x.length > 3 && fw.split(' ').some(y => y.length > 3 && x.slice(0, 5) === y.slice(0, 5)))) return; // le mot se lit dans la définition
            seen.add(fw); out.push({w, d: allemand ? d : d.charAt(0).toLocaleLowerCase('fr-FR') + d.slice(1), k});
        };
        if (which !== 'metiers') (aide?.ENTRIES || []).filter(e => e.k === 'vieux' && (e.lang || 'fr') === 'fr').forEach(e => String(e.t).split(/\s*,\s*/).slice(0, 1).forEach(t => add(t, aide.sens ? aide.sens(e.d) : e.d, 'vieux')));
        if (which !== 'vieux') (Array.isArray(metiers) ? metiers : []).forEach(m => add(m.name, m.desc, 'metier'));
        return out;
    }
    /** n mots tirés au hasard (graine) */
    const pickWords = (list, n, seed) => shuffle(list, rng(String(seed) + ':mots')).slice(0, Math.max(1, Math.min(list.length, n)));
    /**
     * La fausse définition de l'ordinateur : la vraie définition d'un AUTRE mot (« facile » : n'importe lequel ; « moyen » : de la
     * même sorte ; « difficile » : de la même sorte et de longueur voisine), jamais une définition déjà sur la table.
     */
    function aiFake(word, list, level, R, taken = []) {
        const used = new Set([fold(word.d), ...taken.map(fold)]);
        let pool = list.filter(x => fold(x.w) !== fold(word.w) && !used.has(fold(x.d)));
        if (level !== 'facile') { const same = pool.filter(x => x.k === word.k); if (same.length >= 3) pool = same; }
        if (level === 'difficile') { const len = word.d.length; pool = pool.slice().sort((a, b) => Math.abs(a.d.length - len) - Math.abs(b.d.length - len)).slice(0, Math.max(3, Math.ceil(pool.length / 6))); }
        const x = pool.length ? pickOne(pool, R) : null;
        return x ? x.d : i18n('ancien nom d’un outil de la ferme');
    }
    /** le vote de l'ordinateur : la vraie définition avec une chance qui dépend du niveau, sinon une autre (jamais la sienne) */
    function aiVote(n, truth, own, level, R) {
        const p = level === 'facile' ? 0.25 : level === 'difficile' ? 0.7 : 0.45;
        const others = Array.from({length: n}, (_, i) => i).filter(i => i !== own);
        if (others.includes(truth) && R() < p) return truth;
        const lies = others.filter(i => i !== truth);
        return lies.length ? pickOne(lies, R) : truth;
    }
    /**
     * La table d'une manche : la vraie définition et celles des joueurs, mélangées. Une définition inventée identique à la vraie
     * compte comme « trouvée » (son auteur gagne 2 points) et n'est pas montrée ; deux définitions inventées pareilles n'en font qu'une.
     * fakes : [{by, text}] → {defs: [{text, by: [ids], truth}], truth (indice), found: [ids], own: {id: indice}}
     */
    function table(word, fakes, seed) {
        const R = rng(String(seed) + ':table:' + word.w), defs = [{text: word.d, by: [], truth: true}], found = [];
        (fakes || []).forEach(f => {
            const t = String(f.text || '').replace(/\s+/g, ' ').trim(); if (!t) return;
            if (fold(t) === fold(word.d)) { found.push(f.by); return; }
            const same = defs.find(d => !d.truth && fold(d.text) === fold(t));
            if (same) same.by.push(f.by); else defs.push({text: t, by: [f.by], truth: false});
        });
        const mixed = shuffle(defs, R), own = {};
        mixed.forEach((d, i) => d.by.forEach(id => { own[id] = i; }));
        return {defs: mixed, truth: mixed.findIndex(d => d.truth), found, own};
    }
    /**
     * Les points d'une manche : 2 à qui vote pour la vraie (ou l'a écrite sans le savoir), 1 à l'auteur d'une fausse pour chaque
     * voix d'un autre joueur. votes : {id: indice} → {pts: {id: n}, counts: [voix par définition]}
     */
    function score(tab, votes) {
        const pts = {}, counts = tab.defs.map(() => 0), add = (id, n) => { pts[id] = (pts[id] || 0) + n; };
        tab.found.forEach(id => add(id, 2));
        Object.entries(votes || {}).forEach(([id, v]) => {
            const d = tab.defs[v]; if (!d) return; counts[v]++;
            if (tab.own[id] === v) return; // sa propre définition : ne compte pas
            if (d.truth) add(id, 2); else d.by.forEach(a => { if (String(a) !== String(id)) add(a, 1); });
        });
        return {pts, counts};
    }

    /** le classement : [{id, name, score}] → les mêmes, triés, avec leur rang (ex æquo : même rang) */
    function rank(list) {
        const s = list.slice().sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)));
        let r = 0, prev = null; s.forEach((x, i) => { if (x.score !== prev) { r = i + 1; prev = x.score; } x.rank = r; });
        return s;
    }

    const API = {quiz: {KINDS, questions, parseCustom, points, mix}, dico: {words, pickWords, aiFake, aiVote, table, score}, rank, fold};
    if (NODE) module.exports = API;
    root.LCNDA_COUSINADE = API;
})(typeof window !== 'undefined' ? window : globalThis);
