/* LCNDA — 💧 Le démineur des archives humides : le moteur (sans écran). Testé dans Node (tests/test-jeux-reflexion.js).
 * Une salle d'archives de rows × cols boîtes ; certaines cachent une tache d'humidité (la « mine »). On ouvre une boîte :
 * elle dit combien de ses 8 voisines sont humides ; une boîte à 0 ouvre toutes ses voisines d'un coup. On pose une étiquette
 * (le drapeau) sur une boîte qu'on croit humide. Le premier clic est toujours sûr (et ouvre une zone : ses voisines aussi
 * sont sèches quand la salle le permet). On gagne quand toutes les boîtes sèches sont ouvertes.
 * L'état est un objet JSON simple : {r, c, m, mines: [0/1] | null avant le 1er clic, open: [0/1], flag: [0 rien, 1 étiquette, 2 « ? »],
 *   state: 'ready' | 'play' | 'won' | 'lost', boom: case de la tache ouverte, opened: nombre de boîtes ouvertes}.
 */
(function (root) {
    'use strict';
    const LEVELS = {facile: {r: 9, c: 9, m: 10}, moyen: {r: 16, c: 16, m: 40}, difficile: {r: 16, c: 30, m: 99}};
    const LIM = {rMin: 5, rMax: 24, cMin: 5, cMax: 30};
    /** les réglages propres : au moins 1 tache, et au moins 9 boîtes sèches (le premier clic ouvre une zone) */
    function clean(r, c, m) {
        r = Math.max(LIM.rMin, Math.min(LIM.rMax, Math.round(Number(r) || 9)));
        c = Math.max(LIM.cMin, Math.min(LIM.cMax, Math.round(Number(c) || 9)));
        m = Math.max(1, Math.min(r * c - 9, Math.round(Number(m) || 10)));
        return {r, c, m};
    }
    function create(r, c, m) { const k = clean(r, c, m); const n = k.r * k.c; return {...k, mines: null, open: Array(n).fill(0), flag: Array(n).fill(0), state: 'ready', boom: -1, opened: 0}; }
    const clone = s => ({...s, mines: s.mines ? s.mines.slice() : null, open: s.open.slice(), flag: s.flag.slice()});
    function neighbors(s, i) {
        const r = Math.floor(i / s.c), c = i % s.c, out = [];
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
            if (!dr && !dc) continue; const rr = r + dr, cc = c + dc;
            if (rr >= 0 && rr < s.r && cc >= 0 && cc < s.c) out.push(rr * s.c + cc);
        }
        return out;
    }
    /** le chiffre d'une boîte : ses voisines humides */
    const count = (s, i) => (s.mines ? neighbors(s, i).reduce((a, j) => a + s.mines[j], 0) : 0);
    /** poser les taches au premier clic : jamais sur la boîte touchée ni (si possible) sur ses voisines */
    function place(s, safe, rand = Math.random) {
        const n = s.r * s.c, around = new Set([safe, ...neighbors(s, safe)]);
        let cand = []; for (let i = 0; i < n; i++) if (!around.has(i)) cand.push(i);
        if (cand.length < s.m) { cand = []; for (let i = 0; i < n; i++) if (i !== safe) cand.push(i); }
        for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
        s.mines = Array(n).fill(0); cand.slice(0, s.m).forEach(i => { s.mines[i] = 1; });
        s.state = 'play';
    }
    /** ouvrir une boîte (et toute la zone si c'est un 0) ; rend {ok, opened: [cases], boom} */
    function reveal(s, i, rand = Math.random) {
        if (s.state === 'won' || s.state === 'lost' || i < 0 || i >= s.r * s.c) return {ok: false};
        if (s.flag[i] === 1 || s.open[i]) return {ok: false};
        if (s.state === 'ready') place(s, i, rand);
        if (s.mines[i]) { s.state = 'lost'; s.boom = i; s.open[i] = 1; return {ok: true, boom: true, opened: [i]}; }
        const opened = [], todo = [i];
        while (todo.length) {
            const j = todo.pop(); if (s.open[j] || s.flag[j] === 1 || s.mines[j]) continue;
            s.open[j] = 1; s.flag[j] = 0; s.opened++; opened.push(j);
            if (!count(s, j)) neighbors(s, j).forEach(k => { if (!s.open[k]) todo.push(k); });
        }
        checkWin(s);
        return {ok: true, boom: false, opened};
    }
    /** toucher un chiffre déjà ouvert dont toutes les taches voisines sont étiquetées : ouvre les autres voisines */
    function chord(s, i) {
        if (s.state !== 'play' || !s.open[i]) return {ok: false};
        const nb = neighbors(s, i), flags = nb.filter(j => s.flag[j] === 1).length;
        if (!count(s, i) || flags !== count(s, i)) return {ok: false};
        const opened = []; let boom = false;
        for (const j of nb) {
            if (s.open[j] || s.flag[j] === 1) continue;
            if (s.mines[j]) { s.state = 'lost'; s.boom = j; s.open[j] = 1; boom = true; opened.push(j); break; }
            const r = reveal(s, j); if (r.opened) opened.push(...r.opened);
        }
        if (!boom) checkWin(s);
        return {ok: opened.length > 0, boom, opened};
    }
    /** étiquette : rien → étiquette → (« ? » si marks) → rien */
    function flag(s, i, marks = false) {
        if (s.state === 'won' || s.state === 'lost' || s.open[i]) return false;
        s.flag[i] = s.flag[i] === 0 ? 1 : s.flag[i] === 1 && marks ? 2 : 0;
        return true;
    }
    function checkWin(s) {
        if (s.state === 'play' && s.opened === s.r * s.c - s.m) { s.state = 'won'; s.mines.forEach((v, j) => { if (v) s.flag[j] = 1; }); }
    }
    const flagsLeft = s => s.m - s.flag.filter(v => v === 1).length;
    /** une boîte sûre à ouvrir (le conseil) : une voisine d'un chiffre déjà « plein », sinon une boîte sans tache encore fermée */
    function safeHint(s) {
        if (s.state === 'ready') return Math.floor(s.r / 2) * s.c + Math.floor(s.c / 2);
        if (s.state !== 'play') return -1;
        for (let i = 0; i < s.r * s.c; i++) {
            if (!s.open[i] || !count(s, i)) continue;
            const nb = neighbors(s, i), closed = nb.filter(j => !s.open[j]), sure = nb.filter(j => !s.open[j] && s.flag[j] === 1 && s.mines[j]);
            if (sure.length === count(s, i)) { const k = closed.find(j => !s.mines[j] && s.flag[j] !== 1); if (k != null) return k; }
        }
        // sinon : une boîte sèche au bord de ce qui est ouvert
        for (let i = 0; i < s.r * s.c; i++) if (!s.open[i] && !s.mines[i] && s.flag[i] !== 1 && neighbors(s, i).some(j => s.open[j])) return i;
        for (let i = 0; i < s.r * s.c; i++) if (!s.open[i] && !s.mines[i] && s.flag[i] !== 1) return i;
        return -1;
    }
    const API = {LEVELS, LIM, clean, create, clone, neighbors, count, place, reveal, chord, flag, flagsLeft, safeHint};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DEMINEUR = API;
})(typeof window !== 'undefined' ? window : globalThis);
