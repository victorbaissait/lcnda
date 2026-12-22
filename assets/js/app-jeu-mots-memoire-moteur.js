/* LCNDA — 🔤 Jeux de mots et de mémoire (lot « mots-memoire ») : le moteur, sans écran. Testé dans Node (tests/test-jeux-mots-memoire.js).
 *  🟩 Le mot en six essais (six)        🔠 Les lettres voisines (voisines)      ✍️ Lis le vrai mot de l'acte (actes)
 *  📰 Mots fléchés à l'écran (fleches)  🔮 Pense à un ancêtre, l'app devine (devine)
 *  🎵 La mélodie à répéter (melodie)    👀 Le Kim des visages (kim)
 * Écrans : app-jeu-mots-memoire.js (les quatre jeux de mots) et app-jeu-mots-memoire2.js (les trois jeux de mémoire).
 * Ce qui existait est repris, pas refait :
 *  - le dictionnaire français libre et son arbre de lettres : LCNDA_MOTS_GRILLE (app-jeu-plateau3-mots-moteur.js : norm, hasWord, loadDict) ;
 *  - les vieux mots des actes : LCNDA_AIDE_LECTURE.tresorWords() (le dictionnaire de 📜 l'Aide à la lecture, celui du « vieux mot du jour ») ;
 *    les vieux métiers et les objets d'autrefois : LCNDA_MOTS3.LISTS (app-jeu-mots3-moteur.js) ;
 *  - les personnes jouables (jamais un vivant, une fiche confidentielle ni une fiche « respect ») et le hasard à graine : LCNDA_JEUX_LOGIQUE ;
 *  - les questions du 🕵️ Qui est-ce ? (quizQuestions, quizAnswer) : la même logique, retournée (c'est l'app qui pose les questions) ;
 *  - la grille des mots croisés de « ✏️ Mots en grille » (LCNDA_DEFIS.grille.crossword, construite comme celle du trésor, lot 21), et la règle
 *    des mots fléchés du trésor « ➡️ Les mots fléchés de la famille » (H.arrowWords, lot 21 quater : la définition dans la case qui précède son
 *    mot), avec les mêmes définitions courtes (« Métier de … », « Village natal de … ») ;
 *  - la place des mots sur l'image d'un acte : la fonction de l'Atelier de transcription (LCNDA_EXT.txCtx.wordBoxes, heritage-transcribe-contexte.js) :
 *    la place exacte quand la lecture l'a donnée (boîtes de mots), sinon estimée dans la ligne.
 * window.LCNDA_MOTS_MEMOIRE = {dayKey, six, voisines, actes, fleches, devine, melodie, kim}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    const need = (name, file) => { const x = W()[name] || (typeof require === 'function' ? require(file) : null); if (!x) throw new Error(name + ' manquant'); return x; };
    const Lg = () => need('LCNDA_JEUX_LOGIQUE', './app-jeu-famille-logique.js');
    const G = () => need('LCNDA_MOTS_GRILLE', './app-jeu-plateau3-mots-moteur.js');
    const D = () => need('LCNDA_DEFIS', './app-jeu-defis-moteur.js');
    const opt = (name, file) => { try { return need(name, file); } catch (_) { return null; } };
    const rng = s => Lg().rng(String(s));
    const shuffle = (a, R) => Lg().shuffle(a, R);
    /** capitales sans accents, lettres seules (« Pot-au-feu » → POTAUFEU) */
    const key = w => G().norm(w).replace(/[^A-Z]/g, '');
    /** pour comparer une lecture : sans accents, sans majuscules, ſ = s, sans ponctuation */
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ſ/g, 's').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]/g, '');
    const hash = s => { let h = 0x811c9dc5; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
    /** la date du jour, « 2026-12-21 » (heure de l'ordinateur) : la graine des parties du jour */
    const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    /** une personne décédée (une date ou un lieu de décès dans la fiche) : seules celles-là donnent des prénoms et des villages */
    const dead = p => !!p && !p.living && !p.priv && !p.mem && !!(p.dy || p.ddate || p.dtown);
    const firstOf = s => String(s || '').trim().split(/[\s-]/)[0] || '';

    /* ═════════ 🟩 Le mot en six essais ═════════ */
    const SIX_SOURCES = ['vieux', 'prenoms', 'villages', 'tout'];
    /** les vieux mots : ceux des actes (un mot seul), les vieux métiers et les objets d'autrefois → [{w, l}] triés, sans doublon */
    function oldWords() {
        const out = new Map(), add = w => { const l = key(w); if (l.length >= 4 && l.length <= 10 && !out.has(l)) out.set(l, {w, l, kind: 'vieux'}); };
        const AL = opt('LCNDA_AIDE_LECTURE', './app-aide-lecture.js');
        (AL?.tresorWords?.() || []).forEach(([t]) => { if (/^[\p{L}]+$/u.test(t)) add(t); });
        const M3 = opt('LCNDA_MOTS3', './app-jeu-mots3-moteur.js');
        ['metier', 'objet'].forEach(k => (M3?.LISTS?.[k] || []).forEach(add));
        return [...out.values()].sort((a, b) => a.l.localeCompare(b.l));
    }
    /** les prénoms et les villages des personnes décédées seulement (jamais un vivant ni une fiche confidentielle) */
    function treeWords(people, kind) {
        const out = new Map(), add = (w, k) => { w = String(w || '').trim(); const l = key(w); if (l.length >= 4 && l.length <= 10 && !out.has(l)) out.set(l, {w, l, kind: k}); };
        (people || []).filter(dead).forEach(p => {
            if (kind === 'prenoms' || kind === 'tout') add(firstOf(p.first), 'prenoms');
            if (kind === 'villages' || kind === 'tout') [p.btown, p.dtown, ...(p.homes || [])].forEach(t => { if (t && !/\s/.test(String(t).trim())) add(t, 'villages'); });
        });
        return [...out.values()].sort((a, b) => a.l.localeCompare(b.l));
    }
    /** la liste des mots à deviner pour une source ({list, fallback}) ; len : 0 = 5 à 8 lettres, sinon cette longueur */
    function sixPool(source, people, len = 0) {
        const fit = x => (len ? x.l.length === len : x.l.length >= 5 && x.l.length <= 8);
        let list = source === 'vieux' ? oldWords() : source === 'tout' ? [...treeWords(people, 'tout'), ...oldWords()] : treeWords(people, source);
        list = [...new Map(list.filter(fit).map(x => [x.l, x])).values()].sort((a, b) => a.l.localeCompare(b.l));
        let fallback = false;
        if (list.length < 8 && source !== 'vieux') { list = oldWords().filter(fit); fallback = true; }
        return {list, fallback};
    }
    /** le mot : pour la partie du jour, la date choisit (la même pour toute la famille avec la même base et la même source) */
    function sixPick(list, seed) { if (!list.length) return null; return list[hash(`six:${seed}`) % list.length]; }
    /** les couleurs d'un essai : 'ok' (bien placée), 'mal' (dans le mot, ailleurs), 'non' ; les lettres en double comptent juste */
    function sixScore(guess, answer) {
        const g = [...guess], a = [...answer], out = g.map(() => 'non'), left = {};
        a.forEach((ch, i) => { if (g[i] === ch) out[i] = 'ok'; else left[ch] = (left[ch] || 0) + 1; });
        g.forEach((ch, i) => { if (out[i] !== 'ok' && left[ch] > 0) { out[i] = 'mal'; left[ch]--; } });
        return out;
    }
    /** un essai accepté ? {ok, why: 'long' | 'mot'} : la bonne longueur, et un mot du dictionnaire, de la liste, ou tout (libre) */
    function sixValid(guess, len, {isWord = null, list = [], free = false} = {}) {
        const l = key(guess);
        if (l.length !== len) return {ok: false, why: 'long', l};
        // sans dictionnaire (fichier absent), tout mot de la bonne longueur est accepté
        if (free || !isWord || list.some(x => x.l === l) || isWord(l)) return {ok: true, why: '', l};
        return {ok: false, why: 'mot', l};
    }
    /** l'état des touches du clavier : la meilleure couleur vue pour chaque lettre */
    function sixKeys(rows) {
        const rank = {ok: 3, mal: 2, non: 1}, k = {};
        rows.forEach(({l, s}) => [...l].forEach((ch, i) => { if (!k[ch] || rank[s[i]] > rank[k[ch]]) k[ch] = s[i]; }));
        return k;
    }
    /** le partage : de petits carrés, jamais le mot (cb : les couleurs pour daltoniens) */
    function sixShare(rows, {title = 'Le mot en six essais', day = '', won = false, max = 6, cb = false} = {}) {
        const sq = cb ? {ok: '🟧', mal: '🟦', non: '⬜'} : {ok: '🟩', mal: '🟨', non: '⬜'};
        return `${title}${day ? ` · ${day}` : ''} · ${won ? rows.length : 'X'}/${max}\n${rows.map(r => r.s.map(x => sq[x]).join('')).join('\n')}`;
    }
    /** l'ordinateur (pour les essais) : le premier mot de la liste encore possible avec ce qu'on sait */
    function sixFits(l, rows) { return rows.every(r => sixScore(r.l, l).join() === r.s.join()); }
    function sixSolve(answer, list, R = Math.random, max = 6) {
        const rows = []; let cands = list.map(x => x.l).filter(l => l.length === answer.length);
        for (let k = 0; k < max; k++) {
            const g = cands.length ? cands[Math.floor(R() * cands.length)] : answer;
            const s = sixScore(g, answer); rows.push({l: g, s});
            if (g === answer) return {won: true, rows};
            cands = cands.filter(l => l !== g && sixFits(l, rows));
        }
        return {won: false, rows};
    }
    const six = {SOURCES: SIX_SOURCES, MAX: 6, oldWords, treeWords, pool: sixPool, pick: sixPick, score: sixScore, valid: sixValid, keys: sixKeys, share: sixShare, fits: sixFits, solve: sixSolve};

    /* ═════════ 🔠 Les lettres voisines ═════════ */
    // le tirage : des lettres à peu près aussi fréquentes qu'en français ; « QU » sur une seule case
    const VW = 'AAAAAAAEEEEEEEEEEEIIIIIIOOOOOUUUU', CN = 'BBCCCDDDFFGGHJLLLLLMMMNNNNNNPPPQRRRRRRRSSSSSSSTTTTTTTVVXZ';
    const isVowel = t => /^[AEIOUY]/.test(t);
    /** une grille n × n (cases : 'A'…'Z' ou 'QU'), entre 35 et 50 % de voyelles */
    function vGrid(n, R) {
        const N = n * n;
        for (let k = 0; k < 50; k++) {
            const g = Array.from({length: N}, () => { const v = R() < 0.42; const p = v ? VW : CN; const ch = p[Math.floor(R() * p.length)]; return ch === 'Q' ? 'QU' : ch; });
            const v = g.filter(isVowel).length / N;
            if (v >= 0.35 && v <= 0.5 && g.filter(t => t === 'QU').length <= 1) return g;
        }
        return Array.from({length: N}, (_, i) => 'ARISETONLE'[i % 10]);
    }
    const vNeigh = (n, i) => { const r = Math.floor(i / n), c = i % n, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr >= 0 && cc >= 0 && rr < n && cc < n) out.push(rr * n + cc); } return out; };
    /** le chemin d'un mot dans la grille (cases voisines, chacune une seule fois) ou null */
    function vPath(grid, n, word) {
        const w = key(word); if (!w) return null;
        const go = (i, at, used) => {
            const t = grid[i]; if (!w.startsWith(t, at)) return null;
            const nat = at + t.length, path = [...used, i]; if (nat === w.length) return path;
            for (const j of vNeigh(n, i)) if (!path.includes(j)) { const p = go(j, nat, path); if (p) return p; }
            return null;
        };
        for (let i = 0; i < grid.length; i++) { const p = go(i, 0, []); if (p) return p; }
        return null;
    }
    /** un chemin touché du doigt est-il valable (voisines, sans repasser) ; le mot qu'il fait */
    const vPathOk = (n, path) => path.every((i, k) => !k || (vNeigh(n, path[k - 1]).includes(i) && !path.slice(0, k).includes(i)));
    const vWordOf = (grid, path) => path.map(i => grid[i]).join('');
    /** tous les mots du dictionnaire dans la grille (arbre de lettres de LCNDA_MOTS_GRILLE), de min lettres au moins */
    function vSolve(grid, n, T, min = 3, extra = null) {
        const found = new Set();
        if (T) {
            const child = (node, L) => { for (let x = T.first[node]; x >= 0; x = T.next[x]) if (T.ch[x] === L) return x; return -1; };
            const step = (node, t) => { for (let k = 0; k < t.length && node >= 0; k++) node = child(node, t.charCodeAt(k) - 65); return node; };
            const dfs = (i, node, w, used) => {
                const nn = step(node, grid[i]); if (nn < 0) return;
                const nw = w + grid[i]; used[i] = 1;
                if (T.term[nn] && nw.length >= min) found.add(nw);
                if (nw.length < 16) for (const j of vNeigh(n, i)) if (!used[j]) dfs(j, nn, nw, used);
                used[i] = 0;
            };
            for (let i = 0; i < grid.length; i++) dfs(i, 0, '', new Uint8Array(grid.length));
        }
        (extra || []).forEach(w => { const l = key(w); if (l.length >= min && !found.has(l) && vPath(grid, n, l)) found.add(l); });
        return [...found].sort((a, b) => b.length - a.length || a.localeCompare(b));
    }
    /** les points d'un mot : 3 ou 4 lettres 1, 5 lettres 2, 6 lettres 3, 7 lettres 5, 8 et plus 11 */
    const vPoints = w => { const n = key(w).length; return n < 3 ? 0 : n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : n === 7 ? 5 : 11; };
    /** juger un mot proposé : {ok, w, why: 'court' | 'grille' | 'mot' | 'deja', pts} */
    function vJudge(word, grid, n, {min = 3, isWord = null, extra = null, have = []} = {}) {
        const w = key(word);
        if (w.length < min) return {ok: false, w, why: 'court', pts: 0};
        if (have.includes(w)) return {ok: false, w, why: 'deja', pts: 0};
        if (!vPath(grid, n, w)) return {ok: false, w, why: 'grille', pts: 0};
        const fam = !!(extra && extra.has(w));
        if (!fam && isWord && !isWord(w)) return {ok: false, w, why: 'mot', pts: 0};
        return {ok: true, w, why: '', pts: vPoints(w), fam};
    }
    /** une grille assez riche : quelques essais, on garde celle qui a le plus de mots */
    function vMake(n, seed, T, min = 3) {
        let best = null;
        for (let k = 0; k < (T ? 8 : 1); k++) {
            const grid = vGrid(n, rng(`${seed}:voisines:${k}`)), all = T ? vSolve(grid, n, T, min) : [];
            if (!best || all.length > best.all.length) best = {grid, all};
            if (best.all.length >= (n === 4 ? 40 : 80)) break;
        }
        return best;
    }
    /** les mots de l'ordinateur : facile peu de mots courts, moyen davantage, difficile beaucoup (et des longs) */
    function vAi(all, level, R) {
        const p = {facile: 0.12, moyen: 0.3, difficile: 0.6}[level] || 0.3, maxLen = level === 'facile' ? 5 : level === 'moyen' ? 7 : 16;
        return all.filter(w => w.length <= maxLen && R() < p * (w.length >= 7 ? 0.6 : 1));
    }
    /** comparer les listes : un mot trouvé par plusieurs ne compte pour personne (uniques = true) → [{words: [{w, pts, shared}], total}] */
    function vCompare(lists, {uniques = true} = {}) {
        const count = {}; lists.forEach(l => [...new Set(l)].forEach(w => { count[w] = (count[w] || 0) + 1; }));
        return lists.map(l => { const words = [...new Set(l)].map(w => { const shared = count[w] > 1; return {w, shared, pts: uniques && shared && lists.length > 1 ? 0 : vPoints(w)}; });
            return {words, total: words.reduce((a, x) => a + x.pts, 0)}; });
    }
    const voisines = {grid: vGrid, neigh: vNeigh, path: vPath, pathOk: vPathOk, wordOf: vWordOf, solve: vSolve, points: vPoints, judge: vJudge, make: vMake, ai: vAi, compare: vCompare};

    /* ═════════ ✍️ Lis le vrai mot de l'acte ═════════ */
    const SKIP_KINDS = ['skip', 'sign', 'margin', 'note'];
    /**
     * les mots découpables d'actes : acts [{id, title, filename, body, zones: [{x, y, w, h, s, e, wb, wl, kind}]}] ; boxes : la fonction de l'Atelier
     * (wordBoxes(text, zones, s, e) → [{x, y, w, h, exact}]) → [{t, act, filename, x, y, w, h, exact, line: {x, y, w, h}, ctx}]
     */
    function actWords(acts, boxes) {
        const out = [];
        (acts || []).forEach(a => {
            const text = String(a.body || ''), zones = (a.zones || []).filter(z => z && z.e > z.s && z.w > 0 && z.h > 0 && z.e <= text.length && !SKIP_KINDS.includes(z.kind));
            zones.forEach(z => {
                const zt = text.slice(z.s, z.e), rx = /[\p{L}’'-]+/gu; let m;
                while ((m = rx.exec(zt))) {
                    const raw = m[0].replace(/^[’'-]+|[’'-]+$/g, ''); if ([...raw.replace(/[’'-]/g, '')].length < 3) continue;
                    const s = z.s + m.index + m[0].indexOf(raw), e = s + raw.length;
                    const b = boxes ? (boxes(text, [z], s, e) || [])[0] : null; if (!b || !(b.w > 0) || !(b.h > 0)) continue;
                    out.push({t: raw, act: a.id, title: a.title || '', filename: a.filename, x: b.x, y: b.y, w: b.w, h: b.h, exact: !!b.exact, line: {x: z.x, y: z.y, w: z.w, h: z.h}, ctx: zt.trim()});
                }
            });
        });
        return out;
    }
    /** les mots d'une partie : les places exactes d'abord, puis les plus longs ; un même mot une fois ; au plus 4 par ligne d'image */
    function actPick(words, n, R) {
        const seen = new Set(), perLine = new Map(), out = [];
        const sorted = shuffle(words, R).sort((a, b) => (b.exact - a.exact) || (Math.min(b.t.length, 9) - Math.min(a.t.length, 9)));
        const rest = shuffle(sorted.slice(0, Math.max(n * 3, 12)), R);
        for (const w of [...rest, ...sorted]) {
            const f = fold(w.t), lk = `${w.act}:${w.line.x},${w.line.y}`; if (seen.has(f) || (perLine.get(lk) || 0) >= 4) continue;
            seen.add(f); perLine.set(lk, (perLine.get(lk) || 0) + 1); out.push(w); if (out.length >= n) break;
        }
        // au moins un mot bien placé dans l'image (découpe exacte) quand l'acte en a : sinon toutes les découpes seraient estimées
        if (out.length && !out.some(w => w.exact)) { const ex = sorted.find(w => w.exact && !seen.has(fold(w.t))); if (ex) out[out.length - 1] = ex; }
        return out;
    }
    /** trois autres mots qui ressemblent (longueur proche), pris dans les actes puis dans les vieux mots → 4 réponses mélangées */
    function actChoices(word, words, R) {
        const f = fold(word.t), len = word.t.length, pool = new Map();
        words.forEach(w => { const k = fold(w.t); if (k && k !== f && !pool.has(k)) pool.set(k, w.t); });
        oldWords().forEach(x => { const k = fold(x.w); if (k && k !== f && !pool.has(k)) pool.set(k, x.w); });
        const near = shuffle([...pool.values()], R).sort((a, b) => Math.abs(a.length - len) - Math.abs(b.length - len)).slice(0, 8);
        return shuffle([word.t, ...shuffle(near, R).slice(0, 3)], R);
    }
    const lev = (a, b) => { const m = a.length, n = b.length, d = Array.from({length: m + 1}, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
        for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; };
    /** une réponse tapée : 2 points si c'est le mot (accents, majuscules et ſ ne comptent pas), 1 point à une lettre près (5 lettres et plus) */
    function actCheck(typed, answer) {
        const a = fold(typed), b = fold(answer); if (!a) return {ok: false, pts: 0, near: false};
        if (a === b) return {ok: true, pts: 2, near: false};
        if (b.length >= 5 && lev(a, b) <= 1) return {ok: true, pts: 1, near: true};
        return {ok: false, pts: 0, near: false};
    }
    /** une image recadrée autour du mot (un peu de marge), dans l'image */
    const actCrop = (w, iw = Infinity, ih = Infinity, pad = 0.25) => { const px = w.h * pad, x = Math.max(0, w.x - px), y = Math.max(0, w.y - px); return {x, y, w: Math.min(iw - x, w.w + 2 * px), h: Math.min(ih - y, w.h + 2 * px)}; };
    const actes = {words: actWords, pick: actPick, choices: actChoices, check: actCheck, crop: actCrop, fold, lev};

    /* ═════════ 📰 Mots fléchés ═════════ */
    /** les définitions courtes (celles du trésor « ➡️ Les mots fléchés de la famille ») : people (pool) + familles → [{w, k, v}] (k à traduire) */
    function flClues(people, families) {
        const out = new Map(), by = new Map((people || []).map(p => [p.id, p]));
        const add = (w, k, v) => { const u = D().grille.up(w); if (u.length >= 3 && u.length <= 10 && !out.has(u)) out.set(u, {w: u, k, v}); };
        const parents = new Map(), spouses = new Map();
        (families || []).forEach(f => { (f.c || []).forEach(ch => parents.set(ch, [f.a, f.b])); if (f.a && f.b) { spouses.set(f.a, [...(spouses.get(f.a) || []), f.b]); spouses.set(f.b, [...(spouses.get(f.b) || []), f.a]); } });
        (people || []).forEach(p => {
            const f = firstOf(p.first); if (!f) return;
            if (p.job && !/\s/.test(p.job.trim())) add(p.job, 'Métier de {first}', {first: f});
            if (p.btown && !/[\s-]/.test(p.btown)) add(p.btown, 'Village natal de {first}', {first: f});
            (parents.get(p.id) || []).forEach(id => { const q = by.get(id); const qf = q && firstOf(q.first); if (qf) add(qf, q.g === 'f' ? 'Mère de {first}' : 'Père de {first}', {first: f}); });
            (spouses.get(p.id) || []).forEach(id => { const q = by.get(id); if (q && q.last && !/[\s-]/.test(q.last)) add(q.last, p.g === 'f' ? 'Nom de l’époux de {first}' : 'Nom de l’épouse de {first}', {first: f}); });
        });
        return [...out.values()];
    }
    /** la règle des mots fléchés du trésor (H.arrowWords) posée sur une grille de mots croisés : la définition dans la case juste avant
     *  son mot (à gauche pour →, au-dessus pour ↓) ; si cette case porte déjà une lettre, la définition va dans la liste à côté (extra) */
    function flLayout(cross) {
        const clues = {}, extra = [];
        cross.placed.forEach((p, i) => { const r = p.dir === 'h' ? p.r : p.r - 1, c = p.dir === 'h' ? p.c - 1 : p.c, k = `${r},${c}`; if (cross.cells[k]) { extra.push(i); return; } (clues[k] = clues[k] || []).push(i); });
        const all = [...Object.keys(cross.cells), ...Object.keys(clues)].map(k => k.split(',').map(Number)), r0 = Math.min(...all.map(x => x[0])), c0 = Math.min(...all.map(x => x[1]));
        const mv = k => { const [r, c] = k.split(',').map(Number); return `${r - r0},${c - c0}`; };
        const cells = {}; Object.entries(cross.cells).forEach(([k, ch]) => { cells[mv(k)] = ch; });
        const cl = {}; Object.entries(clues).forEach(([k, l]) => { cl[mv(k)] = l.sort((a, b) => (cross.placed[a].dir === 'h' ? 0 : 1) - (cross.placed[b].dir === 'h' ? 0 : 1)); });
        const placed = cross.placed.map(p => ({...p, r: p.r - r0, c: p.c - c0}));
        return {rows: Math.max(...all.map(x => x[0])) - r0 + 1, cols: Math.max(...all.map(x => x[1])) - c0 + 1, cells, clues: cl, placed, extra};
    }
    /** une grille : quelques tirages, on garde celle qui pose le plus de mots avec le moins de définitions à part */
    function flMake(entries, n, seed, size = 13) {
        let best = null;
        for (let k = 0; k < 12; k++) {
            const R = rng(`${seed}:fleches:${k}`), pick = shuffle(entries, R).slice(0, Math.round(n * 1.7)), cross = D().grille.crossword(pick, size);
            if (!cross.placed.length) continue;
            const m = flLayout(cross), v = m.placed.length * 3 - m.extra.length * 2;
            if (!best || v > best.v) best = {v, m};
            if (m.placed.length >= n && !m.extra.length) break;
        }
        return best ? best.m : null;
    }
    const fleches = {clues: flClues, layout: flLayout, make: flMake, wordCells: p => D().grille.wordCells(p), done: (m, t) => D().grille.done(m, t), wrong: (m, t) => D().grille.wrong(m, t)};

    /* ═════════ 🔮 Pense à un ancêtre, l'app devine ═════════ */
    /** la région d'un lieu : ce qui suit la commune (« Treignac, Corrèze, France » → « Corrèze ») ; sinon '' */
    const areaOf = place => { const parts = String(place || '').replace(/\(([^)]*)\)/g, ',$1').split(',').map(s => s.trim()).filter(Boolean); return parts.length > 1 && !/^(france|\d+)$/i.test(parts[1]) ? parts[1] : ''; };
    /** les candidats : les personnes jouables, avec leurs mariages, leurs enfants et la région de naissance (tirés des données lues) */
    function dvPeople(people, data) {
        const mar = new Map(), kids = new Map(), raw = new Map((data?.persons || []).map(p => [p.id, p]));
        (data?.families || []).forEach(f => { [f.a, f.b].forEach(x => { if (x) { mar.set(x, (mar.get(x) || 0) + (f.a && f.b ? 1 : 0)); kids.set(x, (kids.get(x) || 0) + (f.c || []).length); } }); });
        return (people || []).filter(p => p && !p.living && !p.priv && !p.mem).map(p => { const r = raw.get(p.id); const b = r ? (r.birth || r.bapt) : null;
            return {...p, mar: mar.has(p.id) ? mar.get(p.id) : (data ? 0 : null), kids: kids.has(p.id) ? kids.get(p.id) : (data ? 0 : null), area: areaOf(b?.place) || p.area || ''}; });
    }
    const i18n = (s, v) => { const I = W().LCNDA_I18N; return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    /** les questions : celles du Qui est-ce ? (LCNDA_JEUX_LOGIQUE.quizQuestions), plus mariages, enfants, région de naissance, décès */
    function dvQuestions(cands) {
        const qs = Lg().quizQuestions(cands), add = (id, text, test, cat) => { let yes = 0, no = 0; cands.forEach(p => { const r = test(p); if (r === true) yes++; else if (r === false) no++; }); if (yes && no) qs.push({id, text, test, cat, yes, no}); };
        add('mar:1', i18n('S’est-elle mariée, d’après l’arbre ?'), p => (p.mar == null ? null : p.mar >= 1), 'Famille');
        add('mar:2', i18n('S’est-elle mariée plus d’une fois ?'), p => (p.mar == null ? null : p.mar >= 2), 'Famille');
        [1, 3, 6].forEach(n => add(`kids>${n}`, i18n('A-t-elle eu plus de {n} enfants, d’après l’arbre ?', {n: String(n)}), p => (p.kids == null ? null : p.kids > n), 'Famille'));
        const areas = [...new Set(cands.map(p => p.area).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
        areas.forEach(a => add(`area:${a}`, i18n('Est-elle née dans ce coin : {area} ?', {area: a}), p => (p.area ? p.area === a : null), 'Où'));
        const dys = [...new Set(cands.map(p => p.dy).filter(Boolean))].sort((a, b) => a - b);
        [1700, 1750, 1800, 1850, 1900, 1950].forEach(y => { if (dys.length && dys[0] < y && dys[dys.length - 1] >= y) add(`dy<${y}`, i18n('Est-elle morte avant {year} ?', {year: String(y)}), p => (p.dy ? p.dy < y : null), 'Quand'); });
        return qs;
    }
    /** le poids d'un candidat : chaque réponse qui ne lui va pas le divise (une réponse donnée par erreur ne l'écarte pas tout à fait) */
    function dvWeight(p, asked, byId) {
        let miss = 0;
        for (const a of asked) { if (a.answer === 'inconnu') continue; const q = byId(a.id); if (!q) continue; const r = q.test(p); if (r === null) continue; if ((r === true) !== (a.answer === 'oui')) miss++; }
        return 0.12 ** miss;
    }
    /** la question qui coupe le mieux les candidats restants (pesés) : la plus proche de moitié-moitié */
    function dvBest(cands, asked, qs, rejected = []) {
        const byId = id => qs.find(q => q.id === id), w = cands.filter(p => !rejected.includes(p.id)).map(p => [p, dvWeight(p, asked, byId)]);
        const tot = w.reduce((a, x) => a + x[1], 0); if (!tot) return null;
        let best = null;
        for (const q of qs) {
            if (asked.some(a => a.id === q.id)) continue;
            let y = 0, n = 0, u = 0; w.forEach(([p, x]) => { const r = q.test(p); if (r === true) y += x; else if (r === false) n += x; else u += x; });
            if (y < tot * 0.02 || n < tot * 0.02) continue;
            const v = Math.min(y, n) / tot - u / tot * 0.5;
            if (!best || v > best.v + 1e-9) best = {q, v};
        }
        return best ? best.q : null;
    }
    /** les candidats triés du plus probable au moins probable : [{p, w}] (w : la part du total) */
    function dvRank(cands, asked, qs, rejected = []) {
        const byId = id => qs.find(q => q.id === id), w = cands.filter(p => !rejected.includes(p.id)).map(p => ({p, w: dvWeight(p, asked, byId)}));
        const tot = w.reduce((a, x) => a + x.w, 0) || 1; w.forEach(x => { x.w /= tot; });
        return w.sort((a, b) => b.w - a.w || String(a.p.name).localeCompare(String(b.p.name), 'fr'));
    }
    /** proposer un nom ? quand un candidat a nettement plus de chances, ou qu'il n'y a plus de bonne question, ou trop de questions */
    function dvShouldGuess(rank, next, nAsked, maxQ = 20) { if (!rank.length) return false; return !next || nAsked >= maxQ || rank[0].w >= 0.62 || (rank.length > 1 && rank[1].w < 0.02 && rank[0].w > 0.3); }
    /** une partie jouée d'avance (pour les essais) : les réponses vraies pour `secret` → {found, questions, guesses} */
    function dvPlay(cands, secret, {maxQ = 20, maxGuess = 3} = {}) {
        const qs = dvQuestions(cands), asked = [], rejected = []; let guesses = 0;
        for (let k = 0; k < 60; k++) {
            const q = dvBest(cands, asked, qs, rejected), rank = dvRank(cands, asked, qs, rejected);
            if (dvShouldGuess(rank, q, asked.length, maxQ)) {
                guesses++; if (rank[0].p.id === secret.id) return {found: true, questions: asked.length, guesses};
                rejected.push(rank[0].p.id); if (guesses >= maxGuess) return {found: false, questions: asked.length, guesses}; continue;
            }
            asked.push({id: q.id, answer: Lg().quizAnswer(q, secret)});
        }
        return {found: false, questions: asked.length, guesses};
    }
    const devine = {people: dvPeople, questions: dvQuestions, weight: dvWeight, best: dvBest, rank: dvRank, shouldGuess: dvShouldGuess, play: dvPlay, areaOf};

    /* ═════════ 🎵 La mélodie à répéter ═════════ */
    // des notes douces de la gamme pentatonique (do, ré, mi, sol, la, do aigu) : jamais de fausse note entre elles
    const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    /** la suite de la partie : chaque tour ajoute une note au bout (la même suite pour tous les joueurs) */
    const mSeq = (seed, pads, len) => { const R = rng(`${seed}:melodie`), out = []; for (let k = 0; k < len; k++) { let v = Math.floor(R() * pads); if (k >= 2 && v === out[k - 1] && v === out[k - 2]) v = (v + 1) % pads; out.push(v); } return out; };
    /** une touche de plus : 'ok' (la suite entière est juste), 'continue' (bonne note, ce n'est pas fini), 'faux' */
    const mCheck = (seq, input) => { const k = input.length - 1; if (k < 0) return 'continue'; if (input[k] !== seq[k]) return 'faux'; return input.length === seq.length ? 'ok' : 'continue'; };
    /** la vitesse : une note un peu plus rapide à mesure que la suite s'allonge */
    const mTempo = (len, speed = 'normal') => Math.max(220, ({lent: 900, normal: 650, vite: 450}[speed] || 650) - Math.min(8, len) * 20);
    /** l'ordinateur répète la suite : il se trompe parfois (plus souvent quand elle est longue) → l'index de son erreur, ou -1 */
    function mAi(seq, level, R) {
        const p = {facile: 0.07, moyen: 0.03, difficile: 0.012}[level] || 0.03;
        for (let k = 0; k < seq.length; k++) if (R() < p * (1 + seq.length / 8)) return k;
        return -1;
    }
    /** qui joue ensuite parmi ceux encore en lice ; null si le tour est fini */
    const mNext = (alive, from) => { for (let k = from + 1; k < alive.length; k++) if (alive[k]) return k; return null; };
    const melodie = {NOTES, seq: mSeq, check: mCheck, tempo: mTempo, ai: mAi, next: mNext};

    /* ═════════ 👀 Le Kim des visages ═════════ */
    /** le temps pour regarder : un peu plus avec beaucoup de portraits (ms) */
    const kWatch = (n, speed = 'normal') => Math.round((({lent: 2200, normal: 1500, vite: 1000}[speed] || 1500) * n + 2000) / 500) * 500;
    /**
     * une manche : n portraits tirés de people, rangés ; ce qui change : 'disparait' (l'un s'en va : on dit qui) ou 'echange' (deux échangent
     * leur place : on touche les deux). Pour « qui a disparu », 4 réponses : le disparu et 3 personnes qui n'étaient pas sur la grille.
     */
    function kRound(people, n, mode, seed) {
        const R = rng(`${seed}:kim`), pool = shuffle(people, R), shown = pool.slice(0, n), others = pool.slice(n);
        const kind = mode === 'les-deux' ? (R() < 0.5 ? 'disparait' : 'echange') : mode === 'echange' ? 'echange' : 'disparait';
        const order = shown.map(p => p.id);
        if (kind === 'echange' && n >= 2) {
            const a = Math.floor(R() * n); let b = Math.floor(R() * (n - 1)); if (b >= a) b++;
            const after = order.slice(); [after[a], after[b]] = [after[b], after[a]];
            return {kind, before: order, after, cells: [a, b].sort((x, y) => x - y)};
        }
        const gone = Math.floor(R() * n), after = order.map((id, i) => (i === gone ? 0 : id));
        const choices = shuffle([order[gone], ...shuffle(others, R).slice(0, 3).map(p => p.id)], R);
        return {kind: 'disparait', before: order, after, cells: [gone], gone: order[gone], choices};
    }
    /** la réponse : un id (disparait) ou deux cases (echange) */
    function kCheck(rd, ans) {
        if (rd.kind === 'echange') { const s = [...(ans || [])].map(Number).sort((x, y) => x - y); return s.length === 2 && s[0] === rd.cells[0] && s[1] === rd.cells[1]; }
        return Number(ans) === rd.gone;
    }
    /** l'ordinateur : il trouve plus ou moins souvent (moins avec beaucoup de portraits) */
    const kAi = (rd, level, n, R) => R() < ({facile: 0.45, moyen: 0.7, difficile: 0.9}[level] || 0.7) * Math.max(0.5, 1 - Math.max(0, n - 8) / 20);
    const kim = {watch: kWatch, round: kRound, check: kCheck, ai: kAi};

    const API = {dayKey, key, fold, dead, hash, six, voisines, actes, fleches, devine, melodie, kim};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MOTS_MEMOIRE = API;
})(typeof window !== 'undefined' ? window : globalThis);
