/* LCNDA — 🔤 Jeux de mots (groupe « mots 2 ») : 🔤 Le mot le plus long, 🅰️ Petit bac des ancêtres, 🧩 Charades des noms et des villages,
 * et les listes de mots de tous les jours du 🔎 Mot mystère : le moteur, sans écran. Testé dans Node (tests/test-jeux-mots2.js).
 * Ce qui existait déjà est repris, pas refait :
 *  - le dictionnaire français libre (assets/dico/fr-mots.txt.gz, an-array-of-french-words, licence MIT) et son arbre de lettres :
 *    le moteur des 🔠 Mots sur la grille (app-jeu-plateau3-mots-moteur.js, LCNDA_MOTS_GRILLE : loadDict, hasWord, norm) ;
 *  - les mots de l'arbre (prénoms, noms, lieux, métiers ; jamais un vivant ni une fiche confidentielle) : LCNDA_MOTS.words (app-jeu-mots-moteur.js) ;
 *  - les charades (découpe en syllabes, sons, devinettes) : le trésor « 🧩 Les charades des noms et des villages » (X.charade, lot 25) ;
 *  - les colonnes du petit bac : le trésor « 🅰️ Le petit bac des ancêtres » (lot 21 quater, ext.L21qb.BAC, exposé pour ce jeu) ;
 *    les réponses de la famille, comme ce trésor (B.bacFamily) : prénoms, lieux et métiers de l'arbre.
 * window.LCNDA_MOTS3 = {LISTS, THEMES, themeWords, long…, bac…, cha…}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    const need = (name, file) => { const x = W()[name] || (typeof require === 'function' ? require(file) : null); if (!x) throw new Error(name + ' manquant'); return x; };
    const G = () => need('LCNDA_MOTS_GRILLE', './app-jeu-plateau3-mots-moteur.js');
    const Lg = () => need('LCNDA_JEUX_LOGIQUE', './app-jeu-famille-logique.js');
    const X25 = () => { const x = W().LCNDA_EXT?.L25; if (!x) throw new Error('LCNDA_EXT.L25 (heritage-tresors-lot25.js) manquant'); return x; };
    /** capitales sans accents, lettres seules (« Pot-au-feu » → POTAUFEU) */
    const key = w => G().norm(w).replace(/[^A-Z]/g, '');

    /* ═════ Des mots de tous les jours (français ; les jeux de mots restent en français) ═════ */
    const LISTS = {
        prenom: 'Adèle Albert Alphonse Amélie Anatole Antoine Augustine Baptiste Berthe Blanche Bernard Camille Célestin Charles Clémence Denise Désiré Edmond Émile Eugénie Ernest Fernand Félicie Firmin Gaston Germaine Georgette Gustave Henri Hortense Hélène Irène Isidore Joséphine Jules Julien Justine Léon Léontine Louise Lucien Marcel Marguerite Mathilde Norbert Noémie Octave Odette Paul Pauline Philomène Raymond Rosalie René Simone Suzanne Sylvain Théodore Thérèse Ursule Urbain Valentin Victorine Victor Yvonne Zélie',
        lieu: 'Amiens Angers Arles Bayonne Besançon Bordeaux Brest Caen Cahors Colmar Dijon Dinan Dole Épinal Étretat Figeac Foix Grenoble Guéret Honfleur Hyères Issoire Joigny Josselin Laval Lille Lyon Mâcon Metz Millau Nancy Nantes Nevers Orléans Orange Pau Périgueux Quimper Reims Rodez Saumur Sète Tulle Toulouse Troyes Uzès Ussel Valence Vannes Vichy Yvetot',
        metier: 'allumeur apothicaire bourrelier boulanger bûcheron charron cordonnier couturière dentellière drapier forgeron fermier glaneuse horloger huissier imprimeur instituteur journalier laboureur lavandière meunier menuisier notaire nourrice orfèvre palefrenier potier quincaillier rémouleur rempailleur sabotier sellier tisserand tonnelier tailleur tanneur vannier vitrier vigneron berger chapelier ébéniste facteur garde gantier marchand maçon métayer passementier ramoneur sonneur usinier',
        objet: 'alambic almanach baratte bassinoire bougeoir broc cafetière chandelier cruche encrier écritoire faux fléau gramophone guéridon horloge huche jarre lanterne malle napperon ombrelle plumier pétrin quinquet rouet réveil sabot sablier seau tamis théière ustensile vaisselier valise arrosoir buffet coffre dé éventail fourneau gourde lampe miroir panier rabot savon toupie',
        animal: 'âne agneau bélier bœuf brebis canard chèvre cheval cochon coq dindon chat chien étalon génisse jars jument lapin mouton mulet oie oison paon pintade poule poussin porcelet poney taureau truie vache veau verrat abeille bouc caneton furet hérisson hirondelle lièvre ragondin souris',
        plat: 'andouillette aligot baba blanquette bouillabaisse brioche cassoulet choucroute clafoutis crêpe daube éclair far flan fricassée galette gratin gaufre hachis jambon madeleine millefeuille navarin nougat omelette potée quiche ratatouille rillettes soupe tarte tartiflette terrine tourte velouté beignet compote dragée entremets fondue gigot macaron pâté ragoût sablé',
        fruit: 'abricot artichaut betterave cerise carotte chou citrouille épinard fraise framboise groseille haricot laitue mirabelle navet noix oignon poire pomme poireau prune radis rutabaga salsifis tomate topinambour asperge châtaigne figue lentille melon noisette pêche raisin',
        nature: 'arbre bois chêne colline étang forêt fougère hêtre lavoir moulin prairie rivière ruisseau sentier source tilleul vallée verger village bocage cascade clocher fontaine grange jardin lande marais noyer pommier rocher saule',
    };
    Object.keys(LISTS).forEach(k => { LISTS[k] = LISTS[k].split(' '); });
    /** les thèmes des mots mêlés (🔎 Mot mystère : « mots de tous les jours ») */
    const THEMES = ['tous', 'animal', 'metier', 'objet', 'plat', 'fruit', 'nature'];
    /** les mots d'un thème, au format de LCNDA_MOTS.words : [{w, up, l, kind: 'theme', who: []}] */
    function themeWords(theme = 'tous', {min = 3, max = 16} = {}) {
        const list = theme === 'tous' || !LISTS[theme] || theme === 'prenom' || theme === 'lieu' ? THEMES.slice(1).flatMap(t => LISTS[t]) : LISTS[theme];
        const m = new Map();
        list.forEach(w => { const l = key(w); if (l.length >= min && l.length <= max && !m.has(l)) m.set(l, {w, up: G().norm(w), l, kind: 'theme', who: []}); });
        return [...m.values()].sort((a, b) => a.l.localeCompare(b.l));
    }

    /* ═════════ 🔤 Le mot le plus long ═════════ */
    // tirage : des voyelles et des consonnes, à peu près aussi fréquentes qu'en français
    const VOW = 'AAAAAAAAAEEEEEEEEEEEEEEEIIIIIIIIOOOOOOUUUUUUY', CON = 'BBCCCDDDFFGGHHJLLLLLMMMNNNNNNPPQRRRRRRSSSSSSTTTTTTVVXZ';
    const isVow = ch => 'AEIOUY'.includes(ch);
    /** n lettres : au moins 3 voyelles et 3 consonnes (4 pour 10 lettres) */
    const longLimits = n => ({minV: 3, minC: n >= 10 ? 4 : 3});
    /** ce qu'on peut encore tirer : {v: bool, c: bool} */
    function longCan(letters, n) {
        const {minV, minC} = longLimits(n), v = [...letters].filter(isVow).length, c = letters.length - v;
        if (letters.length >= n) return {v: false, c: false};
        return {v: v < n - minC, c: c < n - minV};
    }
    function longDraw(letters, n, kind, rand) {
        const can = longCan(letters, n); if (!can[kind]) return letters;
        const pool = kind === 'v' ? VOW : CON;
        return letters + pool[Math.floor(rand() * pool.length)];
    }
    /** l'ordinateur (ou « au hasard ») tire la suite : un bon mélange (environ 4 voyelles sur 9) */
    function longAuto(letters, n, rand) {
        let s = letters;
        while (s.length < n) { const can = longCan(s, n), v = [...s].filter(isVow).length, want = Math.round(n * 0.42); s = longDraw(s, n, can.v && (!can.c || v < want || (v === want && rand() < 0.2)) ? 'v' : 'c', rand); }
        return s;
    }
    const counts = s => { const c = new Int32Array(26); for (const ch of s) { const k = ch.charCodeAt(0) - 65; if (k >= 0 && k < 26) c[k]++; } return c; };
    /** le mot (capitales A-Z) s'écrit-il avec ces lettres (chacune une fois) ? */
    function canMake(word, letters) { const c = counts(letters); for (const ch of word) { const k = ch.charCodeAt(0) - 65; if (k < 0 || k > 25 || --c[k] < 0) return false; } return true; }
    /** tous les mots du dictionnaire (et des noms de l'arbre) qui s'écrivent avec ces lettres, du plus long au plus court */
    function longWords(T, letters, {extra = [], min = 2} = {}) {
        const out = new Set(), c = counts(letters);
        if (T) {
            let w = '';
            const walk = node => {
                for (let x = T.first[node]; x >= 0; x = T.next[x]) {
                    const L = T.ch[x]; if (!c[L]) continue;
                    c[L]--; w += String.fromCharCode(65 + L);
                    if (T.term[x] && w.length >= min) out.add(w);
                    walk(x);
                    w = w.slice(0, -1); c[L]++;
                }
            };
            walk(0);
        }
        for (const e of extra) { const k = key(e); if (k.length >= min && canMake(k, letters)) out.add(k); }
        return [...out].sort((a, b) => b.length - a.length || a.localeCompare(b));
    }
    /** les points d'un mot : sa longueur ; toutes les lettres utilisées : le double */
    const longScore = (word, n) => (word ? (word.length >= n ? word.length * 2 : word.length) : 0);
    /** juger un mot : {w, ok, why: 'vide' | 'lettres' | 'inconnu' | '', pts, fam} ; isWord(w) → bool, fam(w) → bool */
    function longJudge(raw, letters, isWord, fam = () => false) {
        const w = key(raw || '');
        if (!w) return {w, ok: false, why: 'vide', pts: 0};
        if (!canMake(w, letters)) return {w, ok: false, why: 'lettres', pts: 0};
        const f = fam(w);
        if (!f && !isWord(w)) return {w, ok: false, why: 'inconnu', pts: 0};
        return {w, ok: true, why: '', pts: longScore(w, letters.length), fam: !!f && !isWord(w)};
    }
    /** le mot de l'ordinateur selon son niveau (list : longWords, du plus long au plus court) */
    function longAi(list, level, rand) {
        if (!list.length) return '';
        const best = list[0].length, pick = l => l[Math.floor(rand() * l.length)];
        if (level === 'difficile') return pick(list.filter(w => w.length === best));
        if (level === 'moyen') { const l = list.filter(w => w.length >= best - 2 && w.length < best + 1); return rand() < 0.35 ? pick(list.filter(w => w.length === best)) : pick(l); }
        const l = list.filter(w => w.length >= Math.min(4, best) && w.length <= Math.max(4, best - 3)); return pick(l.length ? l : list);
    }

    /* ═════════ 🅰️ Petit bac ═════════ */
    // les colonnes (leurs titres viennent du trésor : ext.L21qb.BAC) ; les lettres tirées (sans les plus rares, comme le trésor)
    const BAC_KEYS = ['prenom', 'lieu', 'metier', 'objet', 'animal', 'plat'];
    const BAC_LETTERS = 'ABCDEFGHJLMNOPRSTV';
    /** les idées de réponses : la famille d'abord (prénoms, lieux, métiers de l'arbre), puis les mots de tous les jours → {cat: [mots]} */
    function bacIdeas(letter, fam = {}, cats = BAC_KEYS) {
        const out = {};
        cats.forEach(k => {
            const seen = new Set(), l = [];
            [...(fam[k] || []).map(w => ({w, fam: true})), ...(LISTS[k] || []).map(w => ({w, fam: false}))].forEach(o => { const u = key(o.w); if (u[0] === letter && !seen.has(u)) { seen.add(u); l.push(o); } });
            out[k] = l;
        });
        return out;
    }
    /** les réponses de l'ordinateur : facile ≈ 45 %, moyen ≈ 70 %, difficile ≈ 95 % des colonnes */
    function bacAi(ideas, cats, level, rand) {
        const p = {facile: 0.45, moyen: 0.7, difficile: 0.95}[level] || 0.7;
        const out = {};
        cats.forEach(k => { const l = ideas[k] || []; out[k] = l.length && rand() < p ? l[Math.floor(rand() * Math.min(l.length, level === 'facile' ? 3 : l.length))].w : ''; });
        return out;
    }
    /**
     * le premier avis sur une réponse : 'vide' | 'lettre' (ne commence pas par la lettre) | 'connu' (dans les idées, la famille ou le
     * dictionnaire) | 'doute' (à vérifier par les joueurs). Les joueurs ont le dernier mot.
     */
    function bacCheck(answer, letter, cat, ideas, isWord = () => false) {
        const u = key(answer || '');
        if (!u) return 'vide';
        if (u[0] !== letter) return 'lettre';
        if ((ideas[cat] || []).some(o => key(o.w) === u)) return 'connu';
        if (u.length >= 2 && isWord(u)) return 'connu';
        return 'doute';
    }
    /**
     * compter une manche : answers[p][cat] (texte), valid[p][cat] (bool) → {pts: [p][cat], total: [p]}
     * une bonne réponse que personne d'autre n'a donnée : 2 points ; donnée par plusieurs : 1 point (règle du trésor).
     */
    function bacScore(answers, valid, cats) {
        const n = answers.length, pts = answers.map(() => ({})), total = Array(n).fill(0);
        cats.forEach(k => {
            const ok = answers.map((a, p) => (valid[p]?.[k] && key(a?.[k]) ? key(a[k]) : ''));
            ok.forEach((u, p) => { const v = !u ? 0 : ok.filter(x => x === u).length > 1 ? 1 : 2; pts[p][k] = v; total[p] += v; });
        });
        return {pts, total};
    }

    /* ═════════ 🧩 Charades ═════════ */
    /**
     * des charades à deviner, à partir des mots de l'arbre (LCNDA_MOTS.words : kind first / last / places) : la découpe du trésor
     * (X.charade) ; on garde celles qui ont au moins une devinette, les mieux expliquées d'abord, mélangées par paquets.
     * → [{w, up, l, kind, who, lines: [[rang, devinette ou '', syllabe]], known}]
     */
    function chaBuild(words, count, seed) {
        const X = X25(), R = Lg().rng(seed + ':cha');
        const all = (words || []).filter(o => ['first', 'last', 'places'].includes(o.kind)).map(o => { const c = X.charade(o); return c && c.known ? {w: o.w, up: o.up, l: o.l, kind: o.kind, who: (o.who || []).slice(0, 3), lines: c.lines, known: c.known, ratio: c.ratio} : null; }).filter(Boolean);
        const good = Lg().shuffle(all.filter(c => c.ratio >= 0.5), R), rest = Lg().shuffle(all.filter(c => c.ratio < 0.5), R);
        return [...good, ...rest].slice(0, count).map(({ratio, ...c}) => c);
    }
    /** l'indice n° k d'une charade (k ≥ 1) : 1 = le nombre de lettres, 2 = la première lettre, puis les syllabes écrites une à une → {kind, …} */
    function chaHint(c, k) {
        if (k <= 0) return null;
        if (k === 1) return {kind: 'len', n: c.l.length};
        if (k === 2) return {kind: 'first', l: c.l[0]};
        const order = c.lines.map((x, i) => i).sort((a, b) => (c.lines[a][1] ? 1 : 0) - (c.lines[b][1] ? 1 : 0) || a - b);
        const i = order[k - 3]; if (i == null) return null;
        return {kind: 'syl', i, s: c.lines[i][2]};
    }
    const chaMaxHints = c => 2 + c.lines.length;
    /** les points : 5 sans indice, un de moins par indice (au moins 1) */
    const chaPoints = hints => Math.max(1, 5 - hints);
    const chaOk = (c, txt) => key(txt) === c.l;
    /** l'ordinateur trouve-t-il ? (plus il y a d'indices, plus c'est facile) */
    function chaAi(c, level, hints, rand) { const p = ({facile: 0.3, moyen: 0.55, difficile: 0.85}[level] || 0.55) + hints * 0.12 + (c.known / c.lines.length) * 0.1; return rand() < p; }

    const API = {LISTS, THEMES, themeWords, key,
        VOW, CON, longLimits, longCan, longDraw, longAuto, canMake, longWords, longScore, longJudge, longAi,
        BAC_KEYS, BAC_LETTERS, bacIdeas, bacAi, bacCheck, bacScore,
        chaBuild, chaHint, chaMaxHints, chaPoints, chaOk, chaAi};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MOTS3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
