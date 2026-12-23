/* LCNDA — 🎲 Jeux traditionnels, 7e lot : 🐦 le coucou, « l'as qui court » (le moteur et les dessins ; les réglages et la règle sont dans app-jeu-trad7.js).
 * Chargé à la première partie (groupe « jeux-trad7 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad7.js).
 * Ce que le moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD7 = {coucou}
 *
 * Une carte = un nombre : couleur × 13 + rang − 1 (couleurs 0..3 = ♥ ♦ ♠ ♣ ; rangs 1..13 = As..Roi ; l'As est la plus petite, le Roi la plus grande).
 * L'état : hand (une carte par joueur, −1 : pas dans la donne), beans (haricots), pot, dealer, turn, phase 'jeu' | 'fin' (cartes montrées),
 *   act (0 rien, 1 a gardé, 2 a échangé, 3 refusé par un roi), know[k][p] (ce que le joueur k sait de la carte de p : la sienne, celles qu'il a eues en main,
 *   les rois montrés ; −1 = il ne sait pas). L'ordinateur ne lit que vue(s, i) : jamais les autres cartes ni le paquet.
 * Les coups : {t: 'garde'} · {t: 'change'} (avec le voisin, ou avec le paquet pour celui qui donne) · {t: 'donne'} (tour suivant). play note m.r = 1 quand un roi refuse.
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, API = {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], NOM = ['', 'As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'], COUL = ['cœur', 'carreau', 'pique', 'trèfle'], ROI = 13;
    const rang = c => c % 13 + 1, coul = c => Math.floor(c / 13);
    const nomRang = c => T(NOM[rang(c)], {ctx: 'carte'}), nomCarte = c => T('{rank} de {suit}', {rank: nomRang(c), suit: T(COUL[coul(c)], {ctx: 'carte'})});
    const paquet = c => { const out = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) if (c.deck !== '32' || r === 1 || r >= 7) out.push(s * 13 + r - 1); return out; };
    const cri = c => T(String(c.cry || '').trim() || 'Coucou !');

    /* ═════════ 🐦 Le coucou : la règle ═════════ */
    const apres = (s, i) => { let j = (i + 1) % s.n; for (let k = 0; k < s.n && s.beans[j] < 1; k++) j = (j + 1) % s.n; return j; };
    const assis = s => s.hand.map((h, i) => i).filter(i => s.hand[i] >= 0);
    function distribue(s, c, X) {
        const d = paquet(c); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(X.rand() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
        s.hand = s.beans.map(b => (b > 0 ? d.pop() : -1)); s.deck = d; s.phase = 'jeu'; s.act = Array(s.n).fill(0); s.lost = []; s.nul = 0; s.cry = -1; s.top = -1; s.low = 0; s.deal++;
        s.know = s.hand.map((h, k) => s.hand.map((x, p) => (p === k ? x : -1))); s.turn = apres(s, s.dealer);
    }
    /** les cartes montrées : la plus petite perd un haricot */
    function montre(s, c) {
        const L = assis(s), lo = Math.min(...L.map(i => rang(s.hand[i]))), eg = L.filter(i => rang(s.hand[i]) === lo);
        // dans l'ordre de la parole : le premier après celui qui donne
        const tour = i => (i - s.dealer - 1 + s.n) % s.n; let lose = eg.slice().sort((a, b) => tour(a) - tour(b)); if (c.ties === 'un') lose = lose.slice(0, 1);
        s.low = lo; s.phase = 'fin';
        if (lose.length === L.length && lose.every(i => s.beans[i] === 1)) { s.vide++; if (s.vide > 6) lose = lose.slice(0, 1); else { s.nul = 1; lose = []; } } // plus personne n'aurait de haricot : on redonne
        for (const i of lose) { s.beans[i]--; s.pot++; if (!s.beans[i]) s.out[i] = true; }
        s.lost = lose; const left = s.beans.map((b, i) => i).filter(i => s.beans[i] > 0);
        if (left.length === 1) { s.over = true; s.winner = left[0]; s.turn = left[0]; return; }
        // qui touche « Tour suivant » : la personne qui vient de jouer, sinon une personne encore en jeu, sinon une personne qui regarde, sinon le prochain qui donne
        const hum = i => c.players?.[i] && !c.players[i].ai, all = Array.from({length: s.n}, (_, k) => (s.turn + k) % s.n), who = hum(s.turn) ? s.turn : all.find(i => hum(i) && s.beans[i] > 0) ?? all.find(hum);
        s.turn = who ?? apres(s, s.dealer);
    }
    const permis = s => (s.over ? [] : s.phase === 'fin' ? [{t: 'donne'}] : [{t: 'garde'}, {t: 'change'}]);
    const noms = c => i => c.players?.[i]?.name || T('Joueur {n}', {n: i + 1});
    function joue(s, m, c, X) {
        const nm = noms(c); if (m.t === 'donne') { s.dealer = apres(s, s.dealer); distribue(s, c, X); return {anim: {ms: 420 + 70 * assis(s).length}, snd: 'des', say: ['{name} distribue une carte à chacun.', {name: nm(s.dealer)}]}; }
        const i = s.turn, last = i === s.dealer; let say, snd = 'pose', ms = 260; s.cry = -1;
        if (m.t !== 'change') { s.act[i] = 1; say = ['{name} garde sa carte.', {name: nm(i)}]; }
        else if (last) {
            const t = s.deck[s.deck.length - 1]; ms = 760;
            if (rang(t) === ROI) { m.r = 1; s.act[i] = 3; s.top = t; snd = 'faux'; say = ['{name} tire un roi du paquet : l’échange est refusé.', {name: nm(i)}]; }
            else { s.deck.pop(); s.deck.unshift(s.hand[i]); s.hand[i] = t; for (const k of s.know) if (k !== s.know[i]) k[i] = -1; s.know[i][i] = t; s.act[i] = 2; say = ['{name} échange sa carte avec le paquet.', {name: nm(i)}]; }
        } else {
            const j = apres(s, i); ms = 760;
            if (rang(s.hand[j]) === ROI) { m.r = 1; s.act[i] = 3; s.cry = j; for (const k of s.know) k[j] = s.hand[j]; snd = 'faux'; ms = 1100; say = ['{name} veut échanger, mais {other} a un roi : « {cry} »', {name: nm(i), other: nm(j), cry: cri(c)}]; }
            else {
                [s.hand[i], s.hand[j]] = [s.hand[j], s.hand[i]]; for (const k of s.know) [k[i], k[j]] = [k[j], k[i]]; // tout le monde voit l'échange : ce qu'on savait suit la carte
                for (const k of [i, j]) { s.know[k][i] = s.hand[i]; s.know[k][j] = s.hand[j]; } s.act[i] = 2; say = ['{name} échange avec {other}.', {name: nm(i), other: nm(j)}];
            }
        }
        if (last) { montre(s, c); ms += 1100; if (s.lost.length) snd = 'prise'; } else s.turn = apres(s, i);
        return {anim: {ms}, say, snd};
    }

    /* ═════════ l'ordinateur ═════════ */
    /** tout ce que le joueur i a le droit de savoir, et rien d'autre */
    const vue = (s, i, c) => ({i, n: s.n, dealer: s.dealer, inn: s.hand.map(h => h >= 0), know: s.know[i].slice(), act: s.act.slice(), order: i === s.dealer ? [] : Array.from({length: (s.dealer - i + s.n) % s.n}, (_, k) => (i + 1 + k) % s.n).filter(p => s.hand[p] >= 0), pack: paquet(c), un: c.ties === 'un'});
    /** la chance qu'aucune des m autres cartes ne soit plus petite que le rang r (cartes tirées dans pool) */
    const seul = (r, m, pool) => (pool.filter(x => rang(x) >= r).length / Math.max(1, pool.length)) ** m;
    /** le rang à partir duquel on garde sa carte, à m joueurs */
    const seuil = (m, pack) => { for (let r = 1; r <= 12; r++) if (pack.some(x => rang(x) === r) && seul(r, m - 1, pack) <= 1 / m) return r; return 12; };
    function choix(w, niveau, rand) {
        const mine = w.know[w.i], r = rang(mine), inn = w.inn.map((x, p) => p).filter(p => w.inn[p]), m = inn.length, next = w.i === w.dealer ? -1 : w.order[0];
        const K = {t: 'garde'}, C = {t: 'change'}; if (r === ROI) return K;
        if (niveau === 'facile') { if (rand() < .22) return rand() < .5 ? K : C; return r < 4 + rand() * 5 ? C : K; }
        const nk = next >= 0 ? w.know[next] : -1; // ce que je sais de la carte du voisin : un roi montré, une carte que je lui ai donnée
        if (nk >= 0 && (rang(nk) === ROI || rang(nk) <= r)) return K;
        const done = p => p !== w.i && !w.order.includes(p); // il a déjà parlé : sa carte ne changera plus
        if (inn.some(p => done(p) && w.know[p] >= 0 && rang(w.know[p]) < r)) return K;
        const unk = inn.filter(p => w.know[p] < 0), known = new Set(w.know.filter(x => x >= 0)), pool = w.pack.filter(x => !known.has(x)), th = seuil(m, w.pack);
        if (niveau !== 'difficile') return seul(r, unk.length, pool) > 1 / m ? C : K;
        // difficile : il imagine des cartes possibles pour les autres (selon ce que chacun a fait) et compte ses pertes
        const N = 420; let keep = 0, swap = 0, tot = 0; const res = pool.slice(), hand = Array(w.n).fill(-1);
        const suite = (h, from, noise, stock) => { // la fin du tour, chacun joue raisonnablement
            for (let q = from; q < w.order.length; q++) { const p = w.order[q], bad = noise[q] < .1, want = rang(h[p]) < th !== bad && rang(h[p]) !== ROI; if (!want) continue; if (p === w.dealer) { if (rang(stock) !== ROI) h[p] = stock; } else { const z = w.order[q + 1]; if (rang(h[z]) !== ROI) { const x = h[p]; h[p] = h[z]; h[z] = x; } } }
            let lo = 99; for (const p of inn) lo = Math.min(lo, rang(h[p])); if (rang(h[w.i]) !== lo) return 0; if (!w.un) return 1;
            const tour = p => (p - w.dealer - 1 + w.n) % w.n; return inn.every(p => p === w.i || rang(h[p]) !== lo || tour(p) > tour(w.i)) ? 1 : 0;
        };
        for (let z = 0; z < N; z++) {
            for (let k = 0; k < unk.length + 2 && k < res.length; k++) { const j = k + Math.floor(rand() * (res.length - k)), x = res[k]; res[k] = res[j]; res[j] = x; }
            let g = 1; w.know.forEach((x, p) => { hand[p] = x; }); unk.forEach((p, k) => { hand[p] = res[k]; const q = rang(res[k]); if (w.act[p] === 1) g *= q >= th ? .9 : .14; else if (w.act[p] === 3) g *= q < th ? .9 : .14; else if (w.act[p] === 2 && q === ROI) g = 0; });
            if (!g) continue; const noise = w.order.map(() => rand()), st1 = res[unk.length] ?? mine, st2 = res[unk.length + 1] ?? st1;
            tot += g; keep += g * suite(hand.slice(), 0, noise, st1);
            const h = hand.slice(); if (next < 0) { if (rang(st1) !== ROI) h[w.i] = st1; } else if (rang(h[next]) !== ROI) { const x = h[next]; h[next] = h[w.i]; h[w.i] = x; } swap += g * suite(h, 0, noise, st2);
        }
        return tot && swap < keep * .985 ? C : K;
    }

    /* ═════════ les places : des rangées sur une grille, toutes les plaques de la même taille ═════════ */
    const W = 1000, BORD = 13, VOIE = 18, CREUX = 46, AIR = 11; // VOIE : ce qui sépare les cartes du chemin des échanges ; CREUX : au bout d'une rangée de trois, la plaque rentre un peu
    /** où sont la plaque et la carte de chacun, le paquet et le pot. Le joueur 1 est en bas ; on tourne vers la gauche. */
    function places(c) {
        const n = c.players.length, shape = ['ovale', 'longue'].includes(c.shape) ? c.shape : 'ronde', two = shape === 'longue', pair = n % 2 === 0;
        // b joueurs en bas, t en haut, l de chaque côté
        const b = two ? 0 : n > (shape === 'ovale' ? 6 : 16) ? 3 : 1, t = two ? 0 : !pair ? 2 : b === 3 || (shape === 'ovale' && n > 4) ? 3 : 1, l = two ? Math.ceil(n / 2) : (n - b - t) / 2, cb = b === 3 ? CREUX : 0, ct = t === 3 ? CREUX : 0, trois = b === 3 || t === 3;
        const H = two ? clamp(34 + l * 141, 560, 1160) : shape === 'ovale' ? clamp(146 + cb + ct + (l + 1) * 134, 600, 1000) : l < 4 ? 880 : 1000, m = H - 34 - cb - ct, h = Math.min(trois ? 112 : 130, Math.floor(m / (two ? l : l + 2)) - AIR + (two ? 0 : 1)), pas = (m - h) / (two ? Math.max(1, l - 1) : l + 1);
        const tuile = trois || shape === 'ovale' ? 318 : two ? 350 : clamp(Math.round(h * 2.84), 318, 350), cw = Math.round(h / 1.4), pw = tuile - cw - 8, y0 = BORD + h / 2, y1 = H - BORD - 8 - h / 2, cy = (y0 + y1) / 2, L = [], far = W / 2 - BORD - tuile / 2, Ry = (y1 - y0) / 2 * 1.16;
        const add = (x, y, s, v, e = .2) => { const X = x - tuile / 2; L.push({x: s > 0 ? X + cw + 8 : X, y: y - h / 2, s, v, e: e * h, kx: s > 0 ? X + cw / 2 : X + tuile - cw / 2, ky: y, bas: y > cy}); }; // s : −1 à gauche, 1 à droite, 0 au milieu ; v : sa carte donne sur le chemin du haut ou du bas ; e : d'où part et où arrive une flèche
        const cote = (s, k) => { const y = y1 - cb - (two ? k : k + 1) * pas; add(W / 2 + s * (shape === 'ronde' && b === 1 && pas - h > 2 * VOIE ? clamp(far * Math.sqrt(Math.max(0, 1 - ((y - cy) / Ry) ** 2)) * 1.04, tuile / 2 + 12, far) : far), y, s, false); }, coin = (s, y) => add(W / 2 + s * (tuile + 10), y, s, false, .42);
        if (b) add(W / 2, y1, 0, true); if (b === 3) coin(-1, y1 - cb); for (let k = 0; k < l; k++) cote(-1, k);
        if (t === 2) for (const s of [-1, 1]) add(W / 2 + s * (tuile / 2 + 12), y0, s, true); else { if (t === 3) coin(-1, y0 + ct); if (t) add(W / 2, y0, 0, true); if (t === 3) coin(1, y0 + ct); }
        for (let k = l - 1; k >= 0 && L.length < n; k--) cote(1, k); if (b === 3) coin(1, y1 - cb);
        // la table, au milieu : elle laisse passer le chemin des échanges ; le pot à côté du paquet, ou dessous quand la place est étroite
        const bord = q => q.kx - q.s * cw / 2, libre = haut => 2 * (Math.min(...L.filter(q => !q.v && Math.abs(q.ky - cy) < haut / 2 + h).map(q => Math.abs(W / 2 - bord(q)))) - VOIE - 21), debout = libre(170) < 244, dw = 88, ps = 124, tw = debout ? clamp(libre(330), 144, 172) : clamp(libre(170), 244, 280), th = debout ? 2 * ps + 62 : 168, x0 = W / 2 - tw / 2 - 4;
        return {n, W, H, shape, two, P: L, h, cw, ch: h, pw, cy, bord, mx: pas - h > 2 * VOIE ? W : W / 2 + far - tuile / 2 - VOIE, yb: y1 - h / 2 - VOIE, yt: y0 + h / 2 + VOIE, table: [x0, cy - th / 2, tw, th], dw, ps, deck: debout ? [x0 + tw / 2, cy - th / 2 + 20 + dw * .7] : [x0 + (tw - dw - ps) / 3 + dw / 2, cy], pot: debout ? [x0 + tw / 2, cy + th / 2 - 20 - ps / 2] : [x0 + tw - (tw - dw - ps) / 3 - ps / 2, cy]};
    }
    const taille = c => { const z = places(c); return [z.W, z.H]; };
    const mienne = (z, i) => ({x: z.P[i].kx, y: z.P[i].ky, w: z.cw});
    /** le chemin de la carte de i à celle de j (ou au paquet, j = −1) : il longe les cartes, sans passer sous une plaque ni sur la table */
    function chemin(z, i, j) {
        const a = z.P[i], ew = z.cw * .2, mid = W / 2, Y = q => (q.bas ? z.yb : z.yt), dans = (q, y) => Math.abs(y - q.ky) < z.h / 2 - 8, edge = q => q.ky + (q.bas ? -1 : 1) * z.h / 2;
        const X = (s, y0, y1) => { const l = z.P.filter(q => !q.v && q.s === s && q.ky >= Math.min(y0, y1) - 1 && q.ky <= Math.max(y0, y1) + 1).map(z.bord); return s < 0 ? Math.max(...l) + VOIE : Math.min(...l) - VOIE; };
        const net = pts => pts.filter((q, k) => !k || Math.hypot(q[0] - pts[k - 1][0], q[1] - pts[k - 1][1]) > .5);
        const coin = q => q.e > z.h * .3, yc = q => q.ky + (q.bas ? -q.e : q.e); // dans un coin, la flèche passe au-dessus (ou au-dessous) de la plaque du milieu
        if (j < 0) { // vers le paquet : droit dessus, ou en contournant le pot
            const ya = coin(a) ? yc(a) : a.ky;
            const [dx, dy] = z.deck, debout = z.pot[1] > dy + 9, s = a.s || -1, gx = z.dw / 2 + 6, gy = (a.bas ? 1 : -1) * (z.dw * .7 + 6), k = z.table; if (a.v && !(debout && a.bas)) return net([[a.kx, edge(a)], [a.kx, Y(a)], [dx, Y(a)], [dx, dy + gy]]);
            if (debout || s < 0) { const x = X(s, a.ky, dy), d = [[x, dy], [dx + s * gx, dy]]; return net(a.v ? [[a.kx, edge(a)], [a.kx, Y(a)], [x, Y(a)], ...d] : [[z.bord(a), ya], [x, ya], ...d]); }
            const x = X(s, a.ky, a.ky), y = a.bas ? k[1] + k[3] + VOIE + 6 : k[1] - VOIE; return net([[z.bord(a), ya], [x, ya], [x, y], [dx, y], [dx, dy + gy]]);
        }
        const b = z.P[j], y = (q, k) => (coin(q) ? yc(q) : q.ky + k * q.e), out = q => y(q, q.s || 1), inn = q => y(q, -q.s || -1);
        const serre = q => (q.s ? 0 : Math.max(0, q.kx + ew - z.mx)), xo = q => q.kx + (q.bas ? -ew : ew) - serre(q), xi = q => q.kx + (q.bas ? ew : -ew) - serre(q);
        if (a.v && b.v) { if (a.bas === b.bas) return [[xo(a), edge(a)], [xo(a), Y(a)], [xi(b), Y(b)], [xi(b), edge(b)]]; const x = X(a.bas ? -1 : 1, 0, z.H); return net([[xo(a), edge(a)], [xo(a), Y(a)], [x, Y(a)], [x, Y(b)], [xi(b), Y(b)], [xi(b), edge(b)]]); }
        if (a.v) { if (dans(b, Y(a))) return [[xo(a), edge(a)], [xo(a), Y(a)], [z.bord(b), Y(a)]]; const x = X(b.s, a.ky, b.ky); return net([[xo(a), edge(a)], [xo(a), Y(a)], [x, Y(a)], [x, inn(b)], [z.bord(b), inn(b)]]); }
        if (b.v) { if (dans(a, Y(b))) return [[z.bord(a), Y(b)], [xi(b), Y(b)], [xi(b), edge(b)]]; const x = X(a.s, a.ky, b.ky); return net([[z.bord(a), out(a)], [x, out(a)], [x, Y(b)], [xi(b), Y(b)], [xi(b), edge(b)]]); }
        if (a.s === b.s) { const x = X(a.s, a.ky, b.ky), k = a.ky > b.ky ? -1 : 1; return [[z.bord(a), y(a, k)], [x, y(a, k)], [x, y(b, -k)], [z.bord(b), y(b, -k)]]; }
        // d'un côté à l'autre : par le haut quand on part de la gauche, par le bas quand on part de la droite
        const haut = a.s < 0, [, ty, , th] = z.table; if (z.two && Math.abs(a.ky - b.ky) < 2 && (a.ky < ty - 12 || a.ky > ty + th + 20)) return [[z.bord(a), a.ky], [z.bord(b), b.ky]];
        const Yv = z.two ? (haut ? Math.min(ty - VOIE, ...z.P.map(q => q.ky)) : Math.max(ty + th + VOIE + 6, ...z.P.map(q => q.ky))) : haut ? z.yt : z.yb, bout = q => (coin(q) ? (dans(q, Yv) ? Yv : yc(q)) : q.ky), x0 = X(a.s, a.ky, haut ? 0 : z.H), x1 = X(b.s, b.ky, haut ? 0 : z.H);
        return net([[z.bord(a), bout(a)], [x0, bout(a)], [x0, Yv], [x1, Yv], [x1, bout(b)], [z.bord(b), bout(b)]]);
    }

    /* ═════════ les dessins : à plat, un trait noir, du bleu, et les couleurs des joueurs ═════════ */
    /** une enseigne : 0 cœur, 1 carreau, 2 pique, 3 trèfle */
    function enseigne(g, k, x, y, r, col) {
        g.save(); g.translate(x, y); g.scale(r, r); g.fillStyle = col; g.beginPath();
        if (k === 1) { g.moveTo(0, -1); g.lineTo(.74, 0); g.lineTo(0, 1); g.lineTo(-.74, 0); }
        else if (k === 3) { g.arc(0, -.48, .46, 0, 7); g.moveTo(-.04, .24); g.arc(-.5, .24, .46, 0, 7); g.moveTo(.96, .24); g.arc(.5, .24, .46, 0, 7); g.moveTo(.14, -.1); g.lineTo(.36, .98); g.lineTo(-.36, .98); g.lineTo(-.14, -.1); }
        else { const d = k ? -1 : 1; if (k) g.translate(0, -.1); g.moveTo(0, .95 * d); g.bezierCurveTo(-1.35, -.1 * d, -.95, -.95 * d, -.48, -.95 * d); g.bezierCurveTo(-.2, -.95 * d, 0, -.75 * d, 0, -.5 * d); g.bezierCurveTo(0, -.75 * d, .2, -.95 * d, .48, -.95 * d); g.bezierCurveTo(.95, -.95 * d, 1.35, -.1 * d, 0, .95 * d); if (k) { g.closePath(); g.fill(); g.beginPath(); g.moveTo(-.14, .1); g.lineTo(.14, .1); g.lineTo(.36, 1.08); g.lineTo(-.36, 1.08); } }
        g.fill(); g.restore();
    }
    const rouge = (D, k) => (k < 2 ? D.PLAYERS[0] : D.C.black);
    /** une carte (la même que dans les autres jeux de cartes) : son nombre et son enseigne, ou son dos ; sx : sa largeur, quand elle se retourne ; cadre : la couleur qui l'entoure */
    function carte(g, D, x, y, w, o = {}) {
        const C = D.C, h = w * 1.4; g.save(); g.translate(x, y); if (o.sx != null) g.scale(Math.max(.03, o.sx), 1);
        if (o.vide) { g.setLineDash([9, 7]); D.box(g, -w / 2, -h / 2, w, h, {fill: '', lw: 2.5, line: C.grey}); g.restore(); return; }
        if (o.cadre) { const e = 5.5; D.box(g, -w / 2 - e, -h / 2 - e, w + 2 * e, h + 2 * e, {fill: o.cadre, lw: 0}); }
        D.box(g, -w / 2, -h / 2, w, h, {fill: C.white, line: C.black, lw: 3, shadow: o.shadow});
        if (o.up) { const r = rang(o.code), k = coul(o.code), col = rouge(D, k); D.txt(g, RK[r], -w * .24, -h * .29, w * .47, {c: col, m: w * .46, ls: r === 10 ? -w * .03 : 0}); enseigne(g, k, w * .13, h * .16, w * .29, col); }
        else { const e = w * .09, b = o.dos || C.shade; D.box(g, -w / 2 + e, -h / 2 + e, w - 2 * e, h - 2 * e, {fill: b, lw: 0, motif: 'croise', mc: D.mixColor(b, C.white, .45), step: w * .15, mw: 2, box: [-w / 2 + e, -h / 2 + e, w - 2 * e, h - 2 * e]}); }
        g.restore();
    }
    /** un haricot, ou sa place vide (perdu) : un ovale penché, avec son creux */
    function haricot(g, D, x, y, r, {col, vide, trait} = {}) {
        const C = D.C; g.save(); g.translate(x, y); g.rotate(-.5); g.scale(r, r); g.beginPath(); g.ellipse(0, 0, 1, .66, 0, 0, 7); if (!vide) { g.fillStyle = col || C.ink; g.fill(); } g.lineWidth = 2.2 * C.k / r; g.strokeStyle = vide && !trait ? C.mid : C.line; g.stroke();
        if (!vide) { g.beginPath(); g.arc(0, .82, .52, Math.PI * 1.2, Math.PI * 1.8); g.strokeStyle = D.ink(col || C.ink); g.lineWidth = 1.8 / r; g.stroke(); } g.restore();
    }
    /** la plaque d'un joueur : sa couleur et son portrait (ou son initiale), son prénom, ses haricots, et en un mot ce qu'il a fait ; cri : une étiquette noire */
    function plaque(g, D, v, c, x, y, w, h, o) {
        const C = D.C, b = Math.round(h * .7), L = x + b + h * .11, m = x + w - L - 9, lw = o.on ? 5 : 3, nom = c.names === false ? '' : o.nom, fond = o.dehors ? C.soft : C.paper, col = o.dehors ? C.mid : o.col;
        D.box(g, x, y, w, h, {lw, shadow: o.on ? 9 : 0, fill: fond}); D.box(g, x, y, b, h, {fill: col, lw});
        D.face(g, x + b / 2, y + h / 2, b / 2 - lw / 2 - 1, o.per || {name: o.nom}, {sq: true, bg: col});
        if (nom) D.txt(g, nom, L, y + h * .235, v.size(h * .27), {a: 'left', m, c: o.dehors ? C.grey : C.ink});
        const N = Math.max(o.total, o.beans), r = Math.min(h * (nom ? .088 : .12), m / (2.7 * N - .7)), Y = y + h * (nom ? .53 : .37); if (!o.dehors) for (let i = 0; i < N; i++) haricot(g, D, L + r + i * r * 2.7, Y, r, {col: c.beanCol, vide: i >= o.beans, trait: v.print});
        if (o.mot) D.txt(g, o.mot, L, y + h * .81, v.size(Math.max(18, h * .172)), {a: 'left', m, c: o.motc || C.grey, w: 700});
        if (o.cri) { const q = y + h * .4; D.box(g, x, q, w, h * .6, {fill: o.cric || C.ink, lw}); D.txt(g, o.cri, x + w / 2, q + h * .315, v.size(h * .37), {c: D.ink(o.cric || C.ink), m: w - 24}); }
    }
    /** « l'as qui court » : une flèche bleue ; croix : l'échange est refusé */
    function fleche(g, D, pts, o = {}) {
        const C = D.C, n = pts.length, col = o.color || C.blue, w = o.w || 6; if (o.croix) { const [x, y] = pts[n - 2]; D.line(g, pts.slice(0, n - 1), {color: col, w}); D.cross(g, x, y, 10, {color: col, w: 6}); return; }
        const [x1, y1] = pts[n - 2], [x2, y2] = pts[n - 1], a = Math.atan2(y2 - y1, x2 - x1), q = 17, bx = x2 - Math.cos(a) * q, by = y2 - Math.sin(a) * q, N = 11 * Math.sqrt(C.k); D.line(g, [...pts.slice(0, n - 1), [bx, by]], {color: col, w, dash: o.dash}); g.save(); g.fillStyle = col; D.poly(g, [[x2, y2], [bx - Math.sin(a) * N, by + Math.cos(a) * N], [bx + Math.sin(a) * N, by - Math.cos(a) * N]]); g.fill(); g.restore();
    }
    /** ce qui ne bouge pas : le motif autour, et la table */
    function fond(g, c, v, z) {
        const {D} = v, C = D.C, pr = v.print; if (c.around && c.around !== 'uni' && !pr) D.motif(g, null, c.around, [0, 0, z.W, z.H], {color: c.aroundc || C.mid, step: 22});
        const F = pr ? C.paper : c.board === 'bleu' ? C.pale : c.board === 'noir' ? C.black : c.board === 'mien' && c.boardc ? c.boardc : C.paper, [x, y, w, h] = z.table; D.box(g, x, y, w, h, {fill: F, lw: 6, shadow: pr ? 0 : 12, motif: pr ? '' : c.fill, mc: c.fillc || D.mixColor(F, D.ink(F), .2), step: 14});
    }
    function dessine(g, s, c, v) {
        const {D} = v, C = D.C, z = places(c), {P, cw, h} = z, [dx, dy] = z.deck, [px, py] = z.pot, pr = v.print, t = v.t, mv = v.m && v.prev && t < 1 ? v.m : null, A = mv ? v.prev : s, vieux = mv && mv.t !== 'donne', refus = vieux && mv.t === 'change' && s.act[A.turn] === 3, last = vieux && A.turn === A.dealer;
        const k1 = last ? clamp(t / .42, 0, 1) : t, k2 = last ? clamp((t - .42) / .5, 0, 1) : 0, fin = s.phase === 'fin', show = vieux ? A : s, dos = c.back || '', who = v.me === 'all' ? -2 : typeof v.me === 'number' ? v.me : -1, avant = vieux && t < .93, beans = avant ? A.beans : s.beans, pot = avant ? A.pot : s.pot, total = clamp(Math.round(Number(c.beans)) || 3, 1, 5);
        v.cache(`fond:${z.shape}:${z.n}:${pr}`, q => fond(q, c, v, z));
        // le chemin de l'as : les échanges de ce tour
        const joues = vieux ? A : s, voisin = i => (i === s.dealer ? -1 : apres({n: s.n, beans: s.hand.map(q => (q >= 0 ? 1 : 0))}, i)); if (!pr && !s.over) for (let i = 0; i < z.n; i++) { const a = joues.act[i]; if (s.hand[i] >= 0 && a > 1 && i !== s.dealer) fleche(g, D, chemin(z, i, voisin(i)), a === 3 ? {croix: true, color: C.bad} : {}); }
        if (vieux && mv.t === 'change') fleche(g, D, chemin(z, A.turn, voisin(A.turn)), refus && k1 > .45 ? {croix: true, color: C.bad} : {});
        // la table : le paquet et le pot
        if (pr) carte(g, D, dx, dy, z.dw, {vide: true}); else { for (let i = Math.min(2, Math.floor(s.deck.length / 9)); i >= 0; i--) carte(g, D, dx - 3 + i * 4, dy - 3 + i * 4, z.dw, {dos}); if (s.top >= 0 && (!mv || k1 > .5)) carte(g, D, dx - 3, dy - 3, z.dw, {up: true, code: s.top, cadre: C.blue}); }
        const q = z.ps; D.box(g, px - q / 2, py - q / 2, q, q, {lw: 4, fill: C.paper}); if (!pr) D.txt(g, String(pot), px, py - q * .1, v.size(q * .54), {m: q - 16}); D.txt(g, T('Au pot'), px, py + q * .33, v.size(20), {c: C.grey, w: 700, m: q - 12});
        // chacun : sa plaque
        const crie = mv ? (refus && !last && k1 > .45 ? voisin(A.turn) : -1) : s.cry, gagne = s.over && !mv ? s.winner : -1;
        for (let i = 0; i < z.n; i++) {
            const p = P[i], nb = Math.max(0, beans[i]), dehors = nb < 1 && !(s.hand[i] >= 0), a = joues.act[i], moi = i === who, on = !pr && !s.over && !mv && i === s.turn && !fin, perdu = fin && !vieux && s.lost.includes(i); let mot = '', motc = '';
            if (pr) mot = ''; else if (dehors) mot = T('Ne joue plus'); else if (perdu) { mot = T('− 1 haricot'); motc = C.bad; } else if (on) { mot = moi ? T('À toi !') : T('À jouer'); motc = C.blue; } else if (a === 1) mot = moi ? T('Tu as gardé') : T('A gardé'); else if (a === 2) mot = i === s.dealer ? T('Pris au paquet') : moi ? T('Tu as échangé') : T('A échangé'); else if (a === 3) mot = T('Refusé'); else if (i === s.dealer) mot = moi ? T('Tu donnes') : T('Donne');
            plaque(g, D, v, c, p.x, p.y, z.pw, h, {col: v.colors[i] || D.PLAYERS[i % 10], per: c.players[i].ai ? v.people[i] : null, nom: v.names[i] || '', beans: pr ? 0 : nb, total, on: on || i === gagne, dehors, mot, motc, cri: pr ? '' : i === gagne ? T('Gagne le pot') : i === crie ? cri(c) : '', cric: i === gagne ? C.blue : ''});
        }
        // les cartes
        const bas = i => ({x: P[i].kx, y: P[i].ky, w: cw}), low = i => fin && !vieux && s.lost.includes(i), vu = (S, i) => S.phase === 'fin' || who === -2 || i === who || (S.hand[i] >= 0 && rang(S.hand[i]) === ROI && S.know.every(k => k[i] === S.hand[i]));
        const pose = (i, code, o = {}) => { const b = bas(i); carte(g, D, b.x + (o.dx || 0), b.y + (o.dy || 0), b.w, {dos, up: o.up ?? vu(show, i), code, sx: o.sx, cadre: o.cadre, shadow: o.shadow}); }, bouge = new Set(), ei = D.ease(k1), vers = (a, b, e, o) => carte(g, D, a.x + (b.x - a.x) * e + (o.dx || 0), a.y + (b.y - a.y) * e, a.w + (b.w - a.w) * e, {dos, shadow: 7, ...o}), tas = {x: dx - 3, y: dy - 3, w: z.dw};
        if (pr) { for (let i = 0; i < z.n; i++) carte(g, D, P[i].kx, P[i].ky, cw, {vide: true}); return; }
        if (mv && mv.t === 'donne') { // une carte à chacun, dans l'ordre
            const tour = i => (i - s.dealer - 1 + s.n) % s.n, ord = assis(s).sort((a, b) => tour(a) - tour(b)), m = ord.length + 3; ord.forEach((i, r) => { const k = clamp((t * m - r) / 3, 0, 1); bouge.add(i); if (k > 0) vers(tas, bas(i), D.ease(k), {up: vu(s, i) && k > .9, code: s.hand[i], sx: vu(s, i) && k > .8 ? Math.max(.04, Math.abs(k - .9) * 10) : 1}); });
        } else if (vieux && mv.t === 'change') {
            const i = A.turn, up = vu(A, i), f = (a, b) => (e => Math.max(.04, Math.abs(e) / .14)); bouge.add(i);
            if (refus) { const j = last ? -1 : voisin(i), e = Math.sin(Math.PI * clamp(k1 * 1.15, 0, 1)) * .3; if (j >= 0) { bouge.add(j); pose(j, A.hand[j], {up: k1 > .45 || vu(A, j), sx: k1 > .3 && k1 < .6 && !vu(A, j) ? Math.abs(k1 - .45) / .15 : 1, cadre: k1 > .45 ? C.blue : ''}); } vers(bas(i), j < 0 ? tas : bas(j), e, {up, code: A.hand[i]}); }
            else if (last) { if (ei < .5) vers(bas(i), tas, ei * 2, {up, code: A.hand[i]}); else if (k2 <= 0) vers(tas, bas(i), ei * 2 - 1, {up: i === who && ei > .93, code: s.hand[i]}); }
            else { const j = voisin(i), w = Math.sin(ei * Math.PI) * cw * .56, sens = P[i].s || 1; bouge.add(j); for (const [a, b, d] of [[j, i, 1], [i, j, -1]]) { const mine = who === -2 || a === who, get = b === who, seen = mine || (get && t > .86); vers(bas(a), bas(b), ei, {dx: w * d * sens, up: seen, code: A.hand[a], sx: get && !mine && t > .72 ? f()(t - .86) : 1}); } }
        }
        const S2 = last && k1 >= 1 ? s : show; // après le dernier échange, toutes les cartes se retournent
        for (let i = 0; i < z.n; i++) {
            if (S2.hand[i] < 0) { if (!s.over || beans[i] < 1) carte(g, D, P[i].kx, P[i].ky, cw, {vide: true}); continue; } if (bouge.has(i) && !(last && k1 >= 1)) continue;
            if (last && k1 >= 1) { const up = vu(A, i) && A.hand[i] === s.hand[i], r = clamp(k2 * 1.9 - (((i - s.dealer - 1 + s.n) % s.n) / s.n) * .9, 0, 1); pose(i, s.hand[i], up ? {up: true} : {up: r > .5, sx: Math.abs(r - .5) * 2}); continue; }
            const up = vu(show, i); pose(i, S2.hand[i], {dy: vieux && mv.t === 'garde' && i === A.turn ? -Math.sin(t * Math.PI) * 9 : 0, cadre: low(i) ? C.bad : up && who !== -2 && i !== who && rang(S2.hand[i]) === ROI ? C.blue : ''});
            // une carte que je connais, parce que je viens de la donner : son nom, en petit, sur le dos
            const k = !up && who >= 0 ? show.know[who]?.[i] ?? -1 : -1; if (k >= 0) { const b = bas(i), r = cw * .4; D.box(g, b.x - r, b.y - r * .62, r * 2, r * 1.24, {lw: 2.5, fill: C.white, line: C.black}); D.txt(g, RK[rang(k)], b.x - r * .38, b.y + 1, r * .92, {c: rouge(D, coul(k)), m: r * .9}); enseigne(g, coul(k), b.x + r * .48, b.y, r * .34, rouge(D, coul(k))); }
        }
        // les haricots perdus vont au pot
        if (last && t > .78 && t < .93) { const e = D.ease((t - .78) / .15); for (const i of s.lost) { const p = P[i], x0 = p.x + z.pw / 2, y0 = p.y + h * .53; haricot(g, D, x0 + (px - x0) * e, y0 + (py - y0) * e, h * .13, {col: c.beanCol}); } }
        // le conseil : garder (ma carte entourée) ou échanger (la flèche), en pointillé vert
        if (v.hint && s.phase === 'jeu' && !mv) { const b = bas(s.turn); if (v.hint.t === 'change') fleche(g, D, chemin(z, s.turn, voisin(s.turn)), {color: C.ok, dash: [13, 8], w: 7}); else { g.save(); g.setLineDash([13, 8]); D.box(g, b.x - cw / 2 - 4, b.y - h / 2 - 4, cw + 8, h + 8, {fill: '', line: C.ok, lw: 6}); g.restore(); } }
    }

    API.coucou = {
        size: taille,
        create(c, X) { const n = c.players?.length || X.n || 4, b = clamp(Math.round(Number(c.beans)) || 3, 1, 5), s = {n, beans: Array(n).fill(b), pot: 0, out: Array(n).fill(false), dealer: n - 1, deal: 0, vide: 0, over: false, winner: -1}; distribue(s, c, X); return s; },
        legal: permis, play: joue, vue, choix,
        ai: (s, c, niveau, X) => (s.phase === 'fin' ? {t: 'donne'} : choix(vue(s, s.turn, c), niveau, X.rand)),
        hint: (s, c, X) => (s.phase === 'fin' ? {t: 'donne'} : choix(vue(s, s.turn, c), 'difficile', X.rand)),
        // le conseil passe par ici : ne jamais dire que le voisin a un roi avant que le coup soit joué (m.r)
        tell(s, m, c) {
            const nm = noms(c), last = s.turn === s.dealer; if (m.t === 'donne') return ['tour suivant : une carte redonnée à chacun']; if (m.t === 'garde') return ['carte gardée'];
            return last ? (m.r ? ['un roi tiré du paquet : carte gardée'] : ['échange avec le paquet']) : m.r ? ['échange refusé, {name} a un roi : « {cry} »', {name: nm(apres(s, s.turn)), cry: cri(c)}] : ['échange avec {name}', {name: nm(apres(s, s.turn))}];
        },
        status(s, c, names) {
            const nm = i => names?.[i] || noms(c)(i), h = c.players.map((p, i) => i).filter(i => !c.players[i].ai);
            if (s.phase === 'fin') { const card = nomRang(s.low - 1); if (s.nul) return ['Plus petite carte : {card}. Tout le monde perdrait son dernier haricot : personne ne perd, on redonne.', {card}]; return s.lost.length === 1 ? ['Plus petite carte : {card}. {name} perd un haricot.', {card, name: nm(s.lost[0])}] : ['Plus petite carte : {card}. Un haricot chacun au pot pour {names}.', {card, names: s.lost.map(nm).join(', ')}]; }
            const last = s.turn === s.dealer, other = nm(apres(s, s.turn));
            if (h.length === 1 && h[0] === s.turn) { const card = nomCarte(s.hand[s.turn]); return rang(s.hand[s.turn]) === ROI ? ['Ta carte : {card}. Avec un roi, personne ne peut te la prendre : garde-la !', {card}] : last ? ['Ta carte : {card}. C’est toi qui donnes : tu gardes, ou tu échanges avec le paquet ?', {card}] : ['Ta carte : {card}. Tu gardes, ou tu échanges avec {name} ?', {card, name: other}]; }
            return last ? ['À {name} de jouer : garder sa carte, ou l’échanger avec le paquet ?', {name: nm(s.turn)}] : ['À {name} de jouer : garder sa carte, ou l’échanger avec {other} ?', {name: nm(s.turn), other}];
        },
        points(s, c, sel, o = {}) {
            if (s.over) return []; if (s.phase === 'fin') return [{id: 'donne', k: 'btn', main: true, label: ['▶ Tour suivant']}];
            const z = places(c), nm = noms(c), i = s.turn, last = i === s.dealer, j = apres(s, i), b = o.me === i || o.me == null ? mienne(z, i) : {x: z.P[i].kx, y: z.P[i].ky, w: z.cw}, q = last ? {x: z.deck[0] - 6, y: z.deck[1] - 6, w: 78} : {x: z.P[j].kx, y: z.P[j].ky, w: z.cw}, name = nm(j);
            const L = last ? ['🔄 J’échange avec le paquet'] : ['🔄 J’échange avec {name}', {name}];
            return [{id: 'garde', k: 'btn', main: true, label: ['✋ Je garde']}, {id: 'change', k: 'btn', label: L},
                {id: 'ma-carte', k: 'pick', x: b.x, y: b.y, w: b.w + 8, h: b.w * 1.42 + 8, label: ['Garder ma carte']}, {id: 'sa-carte', k: 'pick', x: q.x, y: q.y, w: Math.max(44, q.w + 8), h: Math.max(44, q.w * 1.42 + 8), label: last ? ['Échanger ma carte avec le paquet'] : ['Échanger ma carte avec {name}', {name}]}];
        },
        tap(s, c, id) { const t = {garde: 'garde', 'ma-carte': 'garde', change: 'change', 'sa-carte': 'change', donne: 'donne'}[id], m = permis(s).find(x => x.t === t); return m ? {move: m} : {sel: null}; },
        /** ce que le téléphone du joueur i écrit pour lui seul */
        lines(s, c, i) {
            const nm = noms(c), out = []; if (s.hand[i] < 0) return [['Tu n’as plus de haricot : regarde la fin de la partie.']];
            out.push(['Ta carte : {card}', {card: nomCarte(s.hand[i])}]);
            if (s.phase === 'jeu') { s.know[i].forEach((k, p) => { if (p !== i && k >= 0) out.push(['Tu sais que {name} a : {card}', {name: nm(p), card: nomCarte(k)}]); }); if (!s.act[i]) out.push(i === s.dealer ? ['C’est toi qui donnes : tu peux échanger avec le paquet.'] : ['Ton voisin : {name}', {name: nm(apres(s, i))}]); }
            out.push(s.beans[i] === 1 ? ['Il te reste un haricot.'] : s.beans[i] ? ['Il te reste {n} haricots.', {n: s.beans[i]}] : ['Tu n’as plus de haricot.']); return out.slice(0, 15);
        },
        score: (s, c, i) => s.beans[i],
        result: (s, c) => ({win: s.winner >= 0 ? [s.winner] : [], draw: s.winner < 0, pts: s.beans.slice(), text: ['{name} a encore des haricots quand tous les autres n’en ont plus, et gagne le pot : {n} haricots.', {name: noms(c)(s.winner), n: s.pot}]}),
        open: s => s.phase === 'fin', // les cartes sont montrées : chacun peut regarder
        draw: dessine, places, chemin, mienne, rang, nomCarte, seuil,
    };

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD7 = API;
})(typeof window !== 'undefined' ? window : globalThis);
