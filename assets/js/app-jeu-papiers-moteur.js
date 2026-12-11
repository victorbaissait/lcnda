/* LCNDA — 📝 Petits papiers : les règles, sans écran (testées dans Node : tests/test-jeux-cartes2.js). L'écran est dans app-jeu-papiers.js.
 *
 * Le jeu de société des familles : chacun écrit des mots ou des noms sur des papiers, on les met dans un chapeau, puis en équipes, trois manches :
 *   1. Décrire (tous les mots qu'on veut, sauf ceux du papier), 2. Un seul mot, 3. Mimer (sans un mot).
 * Chaque équipe joue à son tour, contre la montre : un joueur fait deviner autant de papiers qu'il peut. Un papier trouvé = 1 point.
 * Quand le chapeau est vide, la manche est finie : on remet tous les papiers dans le chapeau pour la manche suivante.
 * Les papiers proposés par défaut viennent de l'arbre : des ancêtres décédés et des lieux (jamais un vivant ni une fiche confidentielle).
 *
 * API (window.LCNDA_PAPIERS) : ROUNDS, create({teams, papers, secs, seed, skip}), addPaper(st, text), clean(text), suggest(people, n, seed, {people, places}),
 *   startTurn(st), found(st), skip(st), tick(st, ms), timeUp(st), nextRound(st), leader(st), winners(st).
 * Un état : {teams: [{name, color}], papers: [{id, t, kind, hint}], round 1..3, phase 'write'|'ready'|'turn'|'roundEnd'|'over',
 *   bowl: [id…] (le chapeau, dans l'ordre du tirage), cur: id|null, team, left (ms), secs, scores: [n…], byRound: [[n…]…], turnFound: [id…], log}.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const I18 = () => (typeof window !== 'undefined' && window.LCNDA_I18N) || null;
    const i18n = (s, v) => { const I = I18(); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    /** le même petit hasard que les autres jeux (mulberry32 sur une graine texte) */
    function rng(seed) { let h = 1779033703 ^ String(seed).length; for (const ch of String(seed)) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const shuffle = (list, R) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const ROUNDS = [
        {n: 1, icon: '🗣', name: 'Décrire', rule: 'Fais deviner avec toutes les phrases que tu veux, sans dire un mot du papier (ni le traduire, ni l’épeler).'},
        {n: 2, icon: '☝', name: 'Un seul mot', rule: 'Un seul mot pour faire deviner : choisis bien ! Ton équipe n’a droit qu’à une réponse par papier.'},
        {n: 3, icon: '🤫', name: 'Mimer', rule: 'Sans un mot ni un bruit : mime ! Les papiers sont maintenant connus de tout le monde.'},
    ];
    const R = st => rng(`${st.seed}:${st.round}:${st.rs++}`);
    const log = (st, m) => { st.log.push(m); if (st.log.length > 60) st.log.shift(); };
    const tn = (st, k) => st.teams[k]?.name || i18n('Équipe {n}', {n: String(k + 1)});
    /** un papier écrit à la main : une ligne, sans espaces en trop, 60 caractères au plus */
    const clean = t => String(t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    const norm = t => clean(t).toLocaleLowerCase('fr-FR').normalize('NFD').replace(/[̀-ͯ]/g, '');

    function create(o = {}) {
        const teams = (Array.isArray(o.teams) && o.teams.length >= 2 ? o.teams : [{name: i18n('Équipe {n}', {n: '1'})}, {name: i18n('Équipe {n}', {n: '2'})}]).slice(0, 6).map(x => ({name: clean(x.name) || '?', color: x.color || '#000'}));
        const st = {seed: String(o.seed ?? 'x'), rs: 0, teams, papers: [], round: 1, phase: o.write ? 'write' : 'ready', bowl: [], cur: null, team: 0,
            secs: [30, 45, 60, 90].includes(Number(o.secs)) ? Number(o.secs) : 45, left: 0, skipOk: o.skip !== false, scores: teams.map(() => 0), byRound: [teams.map(() => 0)], turnFound: [], turns: 0, log: [], over: false};
        st.left = st.secs * 1000;
        (o.papers || []).forEach(p => addPaper(st, p));
        if (st.phase !== 'write') fill(st);
        return st;
    }
    /** ajouter un papier ({t, kind, hint} ou un texte) ; refusé s'il est vide ou déjà dans le chapeau */
    function addPaper(st, p) {
        const x = typeof p === 'string' ? {t: p} : (p || {}), t = clean(x.t);
        if (!t || st.papers.some(q => norm(q.t) === norm(t)) || st.papers.length >= 200) return false;
        st.papers.push({id: st.papers.length, t, kind: ['person', 'place', 'word'].includes(x.kind) ? x.kind : 'word', hint: clean(x.hint || '')});
        return true;
    }
    /** le chapeau plein : tous les papiers, mélangés */
    function fill(st) { st.bowl = shuffle(st.papers.map(p => p.id), R(st)); st.cur = null; }
    /** fin de l'écriture : on mélange et on commence */
    function closeWriting(st) { if (st.phase !== 'write') return false; if (st.papers.length < 3) return false; st.phase = 'ready'; fill(st); return true; }
    function startTurn(st) {
        if (st.phase !== 'ready' || !st.bowl.length) return false;
        st.phase = 'turn'; st.turnFound = []; st.cur = st.bowl.shift(); st.turns++;
        return true;
    }
    function found(st) {
        if (st.phase !== 'turn' || st.cur == null) return false;
        st.scores[st.team]++; st.byRound[st.round - 1][st.team]++; st.turnFound.push(st.cur);
        st.cur = st.bowl.length ? st.bowl.shift() : null;
        if (st.cur == null) {
            st.phase = 'roundEnd'; st.lastTeam = st.team;
            log(st, i18n('Le chapeau est vide : fin de la manche {n}.', {n: String(st.round)}));
            if (st.round >= ROUNDS.length) finish(st);
        }
        return true;
    }
    /** passer : le papier retourne au fond du chapeau (s'il en reste d'autres) */
    function skip(st) {
        if (st.phase !== 'turn' || st.cur == null || !st.skipOk || !st.bowl.length) return false;
        st.bowl.push(st.cur); st.cur = st.bowl.shift(); return true;
    }
    function tick(st, ms) { if (st.phase !== 'turn') return false; st.left = Math.max(0, st.left - Math.max(0, Number(ms) || 0)); if (st.left <= 0) { timeUp(st); return true; } return false; }
    /** le temps est fini : le papier en cours retourne dans le chapeau (au hasard), au tour de l'équipe suivante */
    function timeUp(st) {
        if (st.phase !== 'turn') return false;
        if (st.cur != null) { const at = Math.floor(R(st)() * (st.bowl.length + 1)); st.bowl.splice(at, 0, st.cur); st.cur = null; }
        log(st, i18n('{team} : {n} papiers trouvés.', {team: tn(st, st.team), n: String(st.turnFound.length)}));
        st.team = (st.team + 1) % st.teams.length; st.left = st.secs * 1000; st.phase = 'ready';
        return true;
    }
    /** la manche suivante : tous les papiers dans le chapeau ; l'équipe qui a vidé le chapeau garde la main avec le temps qui lui restait (au moins 10 s) */
    function nextRound(st) {
        if (st.phase !== 'roundEnd' || st.over) return false;
        log(st, i18n('{team} : {n} papiers trouvés.', {team: tn(st, st.team), n: String(st.turnFound.length)}));
        st.round++; st.byRound.push(st.teams.map(() => 0)); fill(st); st.phase = 'ready';
        if (st.left < 10000) { st.team = (st.team + 1) % st.teams.length; st.left = st.secs * 1000; }
        return true;
    }
    function finish(st) {
        st.over = true; st.phase = 'over'; st.cur = null;
        const w = winners(st);
        log(st, w.length > 1 ? i18n('Égalité : {teams} !', {teams: w.map(k => tn(st, k)).join(', ')}) : i18n('{team} gagne avec {n} points !', {team: tn(st, w[0]), n: String(st.scores[w[0]])}));
    }
    const winners = st => { const best = Math.max(...st.scores); return st.scores.map((v, k) => k).filter(k => st.scores[k] === best); };
    const leader = st => winners(st)[0];

    /**
     * des papiers venus de l'arbre : des ancêtres (décédés : le cadre des jeux ôte déjà les vivants et les fiches confidentielles) et des lieux.
     * people : la liste de LCNDA_JEUX_LOGIQUE.pool ; n : combien en tout ; o : {people: bool, places: bool}
     */
    function suggest(people, n, seed, o = {}) {
        const Rr = rng(String(seed) + ':papiers'), out = [], want = Math.max(0, Number(n) || 0);
        const usePeople = o.people !== false, usePlaces = o.places !== false;
        const dead = (people || []).filter(p => p && p.first && p.last && !p.living && (p.dy || (p.by && p.by < 1920)));
        const persons = shuffle(dead, Rr).map(p => ({t: `${p.first} ${String(p.last).toLocaleUpperCase('fr-FR')}`, kind: 'person', hint: [p.by || p.dy ? `${p.by || '?'} – ${p.dy || '?'}` : '', p.btown || p.dtown || ''].filter(Boolean).join(', ')}));
        const towns = new Map();
        (people || []).forEach(p => [p.btown, p.dtown, ...(p.homes || [])].forEach(t => { const k = clean(t); if (k && k.length > 1) towns.set(norm(k), k); }));
        const places = shuffle([...towns.values()], Rr).map(t => ({t, kind: 'place', hint: i18n('un lieu de l’arbre')}));
        // moitié personnes, moitié lieux (ou ce qu'il y a)
        const a = usePeople ? persons : [], b = usePlaces ? places : [];
        let i = 0, j = 0;
        while (out.length < want && (i < a.length || j < b.length)) { if (i < a.length && (j >= b.length || out.length % 2 === 0)) out.push(a[i++]); else if (j < b.length) out.push(b[j++]); }
        const seen = new Set();
        return out.filter(p => { const k = norm(p.t); if (seen.has(k)) return false; seen.add(k); return true; });
    }

    root.LCNDA_PAPIERS = {ROUNDS, rng, create, addPaper, closeWriting, clean, suggest, startTurn, found, skip, tick, timeUp, nextRound, leader, winners, fill};
})();
