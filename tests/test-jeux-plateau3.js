'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 jeux du groupe « plateau 3 » : ⬡ Hex, ⬢ Fanorona, 🚧 Course à barricades, 🔥 Nim et Marienbad, 🔠 Mots sur la grille.
 *     node tests/test-jeux-plateau3.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (require) : hex (voisins, victoire, règle du gâteau, jamais de nulle) ; fanorona (départ, prises par
 *    approche et par éloignement, prise obligatoire, chaînes sans même direction ni retour, arrêt) ; course (le réseau, pas exacts,
 *    barricades infranchissables, prise renvoyée à la maison, barricade reposée hors ligne du bas, arrivée pile) ; nim (jeu parfait
 *    = théorie de Bouton, normale et « qui prend la dernière perd », limite de 3) ; mots (grille bonus symétrique, sac de 100,
 *    règles de pose, points, 50 de plus, générateur de coups complet et juste, fin de partie). Pour chaque jeu, l'ordinateur
 *    « difficile » (le niveau fort) bat nettement le « facile ».
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (clics, ↶, ordinateur qui répond),
 *    reprise après rechargement, prénoms d'ancêtres et noms de l'arbre dans le jeu de lettres (jamais un vivant ni une fiche
 *    confidentielle), aucun POST, 390 px clair et sombre sans débordement, anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const X = require('../assets/js/app-jeu-plateau3-hex-moteur.js');
const F = require('../assets/js/app-jeu-plateau3-fanorona-moteur.js');
const B = require('../assets/js/app-jeu-plateau3-barricades-moteur.js');
const N = require('../assets/js/app-jeu-plateau3-nim-moteur.js');
const M = require('../assets/js/app-jeu-plateau3-mots-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['hex', 'fanorona', 'barricades', 'nim', 'motsgrille'];

(async () => {
    console.log('⬡ Hex (moteur)');
    await t('voisins (6 au milieu, 2 ou 3 aux coins), victoire haut-bas et gauche-droite, case prise refusée', () => {
        const nb = X.neighbors(7); assert.equal(nb[3 * 7 + 3].length, 6); assert.equal(nb[0].length, 2); assert.equal(nb[6].length, 3);
        const s = X.create(7, {swap: false});
        for (let r = 0; r < 7; r++) { assert.ok(X.play(s, r * 7 + 2)); if (r < 6) assert.ok(X.play(s, r * 7 + 5)); }
        assert.equal(s.winner, 0, 'rouge relie le haut et le bas'); assert.equal(X.winPath(s, 0).length, 7);
        const b = X.create(7, {swap: false}); X.play(b, 0);
        assert.equal(X.play(b, 0), false, 'case prise');
        for (let c = 0; c < 7; c++) { X.play(b, 3 * 7 + c); if (c < 6) X.play(b, 6 * 7 + c); }
        assert.equal(b.winner, 1, 'bleu relie la gauche et la droite');
    });
    await t('règle du gâteau : le second prend le premier pion (case symétrique), puis c’est au premier ; seulement au 2e coup', () => {
        const s = X.create(9); X.play(s, 1 * 9 + 4);
        assert.ok(X.legal(s).includes(X.SWAP)); assert.ok(X.play(s, X.SWAP));
        assert.deepEqual([s.b[1 * 9 + 4], s.b[4 * 9 + 1], s.turn], [-1, 1, 0]);
        assert.ok(!X.legal(s).includes(X.SWAP)); assert.equal(X.play(s, X.SWAP), false);
        const n = X.create(9, {swap: false}); X.play(n, 40); assert.ok(!X.legal(n).includes(X.SWAP));
    });
    await t('jamais de partie nulle : un plateau rempli au hasard a toujours un gagnant', () => {
        for (let k = 0; k < 40; k++) { const s = X.create(k % 2 ? 7 : 11, {swap: false}), R = L.rng('hf' + k); while (s.winner < 0) { const l = X.legal(s); assert.ok(l.length, 'il reste une case'); X.play(s, l[Math.floor(R() * l.length)]); } }
    });
    await t('l’ordinateur : coups légaux ; le difficile (fort) bat nettement le facile ; il répond en moins de 2 s sur 11 × 11', () => {
        let w = 0;
        for (let k = 0; k < 6; k++) {
            const s = X.create(7, {swap: k % 3 === 0}), R = L.rng('hx' + k), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile'];
            while (s.winner < 0) assert.ok(X.play(s, X.bestMove(s, {level: lv[s.turn], rand: R, ms: 250})), 'coup légal');
            if (lv[s.winner] === 'difficile') w++;
        }
        assert.ok(w >= 5, `${w} / 6`);
        const s = X.create(11); X.play(s, 5); const t0 = Date.now(); X.bestMove(s, {level: 'difficile', ms: 700}); assert.ok(Date.now() - t0 < 2000);
    });

    console.log('⬢ Fanorona (moteur)');
    const fb = (cells, turn = 0) => { const s = F.create(); s.b.fill(-1); Object.entries(cells).forEach(([i, v]) => { s.b[Number(i)] = v; }); s.turn = turn; return s; };
    await t('départ : 22 pions chacun, le centre vide, 5 premiers coups (tous des prises) ; diagonales des points pairs', () => {
        const s = F.create(); assert.deepEqual([F.count(s, 0), F.count(s, 1), s.b[22]], [22, 22, -1]);
        const l = F.legal(s); assert.equal(l.length, 5); assert.ok(l.every(m => m.kind && m.to === 22));
        assert.equal(F.hasDiag(0), true); assert.equal(F.hasDiag(1), false); assert.equal(F.step(1, 7), -1, 'pas de diagonale depuis un point impair');
    });
    await t('prise par approche et par éloignement : toute la file sans trou ; on choisit quand les deux sont possibles', () => {
        // ligne 2 : blanc en 20 (2,2), noirs en 22, 23 et 25 (trou en 24) ; noir en 19 (2,1) derrière
        const s = fb({20: 0, 22: 1, 23: 1, 25: 1, 19: 1, 44: 1});
        const both = F.legal(s).filter(m => m.from === 20 && m.to === 21);
        assert.deepEqual(both.map(m => m.kind).sort(), ['a', 'w']);
        assert.deepEqual(both.find(m => m.kind === 'a').caps, [22, 23], 'la file s’arrête au trou');
        assert.deepEqual(both.find(m => m.kind === 'w').caps, [19]);
        F.play(s, both.find(m => m.kind === 'a')); assert.deepEqual([s.b[22], s.b[23], s.b[25], s.b[19]], [-1, -1, 1, 1]);
    });
    await t('prendre est obligatoire ; chaîne : jamais la même direction, jamais un point déjà touché ; on peut s’arrêter', () => {
        const s = fb({20: 0, 22: 1, 39: 1, 0: 0, 44: 1}); // après 20 → 21 (prise de 22), 21 → 30 peut prendre 39 par approche
        assert.ok(F.legal(s).every(m => m.kind), 'seules les prises');
        assert.ok(F.play(s, {from: 20, to: 21, kind: 'a'})); // prend 22, puis 21 peut continuer ?
        assert.equal(s.turn, 0, 'le même joueur continue (une autre prise existe)');
        const l = F.legal(s); assert.ok(l.some(m => m.stop), 's’arrêter est permis');
        assert.ok(l.filter(m => !m.stop).every(m => m.from === 21 && m.dir !== s.chain.dir && !s.chain.visited.includes(m.to)));
        F.play(s, {stop: true}); assert.equal(s.turn, 1);
        const q = fb({10: 0, 44: 1}); assert.ok(F.legal(q).every(m => !m.kind), 'sans prise : un pas simple');
    });
    await t('fin : plus de pion = perdu ; l’ordinateur difficile (fort) bat nettement le facile', () => {
        const e = fb({20: 0, 22: 1}); F.play(e, {from: 20, to: 21, kind: 'a'}); assert.deepEqual([e.over, e.winner], [true, 0]);
        let w = 0;
        for (let k = 0; k < 4; k++) {
            const s = F.create(), R = L.rng('fa' + k), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; let g = 0;
            while (!s.over && g++ < 300) { const p = s.turn; for (const m of F.bestTurn(s, {level: lv[p], rand: R, ms: 200})) assert.ok(F.play(s, m), 'pas légal'); assert.ok(s.over || s.turn !== p, 'le tour est fini'); }
            if (s.winner >= 0 && lv[s.winner] === 'difficile') w++;
        }
        assert.ok(w >= 3, `${w} / 4`);
    });

    console.log('🚧 Course à barricades (moteur)');
    await t('le réseau : 101 points, 4 maisons, 8 barricades, l’arrivée atteignable de chaque maison', () => {
        assert.equal(B.PTS.length, 101); assert.equal(B.HOMES.length, 4); assert.equal(B.BARS0.length, 8);
        const d = B.distMap(B.create(2), 0); B.HOMES.forEach(h => assert.ok(Number.isFinite(d[h]))); assert.deepEqual([d[B.HOMES[1]], d[B.HOMES[0]]], [13, 17]);
        assert.ok(B.BARS0.every(B.canHoldBar)); assert.ok(!B.canHoldBar(B.START[0]) && !B.canHoldBar(B.GOAL));
    });
    await t('pas exacts, sans repasser ; on passe sur les pions, jamais sur une barricade (mais on peut s’y poser)', () => {
        const s = B.create(2); s.phase = 'move'; s.die = 1;
        assert.deepEqual(B.dests(s, 0, 0), [B.START[1]], 'sortir de la maison : 1 = le point de départ');
        s.die = 3; const d3 = B.dests(s, 0, 0); assert.ok(d3.every(i => B.distMap(s, 0)[i] >= 0) && d3.length >= 2);
        const id = (x, y) => B.ID[x + ',' + y];
        const t2 = B.create(2); t2.phase = 'move'; t2.pawns[0][0] = id(8, 2); t2.die = 2;
        assert.ok(!B.dests(t2, 0, 0).includes(B.GOAL), 'la barricade (8,1) arrête');
        t2.die = 1; assert.ok(B.dests(t2, 0, 0).includes(id(8, 1)), 'on peut finir sur la barricade');
        const t3 = B.create(2); t3.phase = 'move'; t3.pawns[0][0] = id(5, 2); t3.pawns[1][0] = id(6, 2); t3.die = 2;
        assert.ok(B.dests(t3, 0, 0).includes(id(7, 2)), 'on passe par-dessus un pion');
    });
    await t('prise : le pion retourne à la maison ; barricade prise puis reposée (jamais sur la ligne du bas) ; arrivée pile = victoire', () => {
        const id = (x, y) => B.ID[x + ',' + y];
        const s = B.create(2); s.phase = 'move'; s.pawns[0][0] = id(5, 2); s.pawns[1][1] = id(7, 2); s.die = 2;
        const r = B.move(s, 0, id(7, 2)); assert.ok(r.ok && r.cap); assert.equal(s.pawns[1][1], -1); assert.equal(s.turn, 1);
        const b = B.create(2); b.phase = 'move'; b.pawns[0][0] = id(8, 2); b.die = 1;
        assert.ok(B.move(b, 0, id(8, 1)).bar); assert.equal(b.phase, 'place'); assert.equal(b.bars.length, 7);
        const spots = B.placeSpots(b); assert.ok(spots.every(i => B.PTS[i].y < 10)); assert.ok(!spots.includes(id(8, 1)), 'pas sous un pion');
        assert.equal(B.place(b, id(0, 10)), false); assert.ok(B.place(b, id(3, 2))); assert.equal(b.bars.length, 8);
        const w = B.create(2); w.phase = 'move'; w.pawns[0][0] = id(8, 1); w.bars = w.bars.filter(i => i !== id(8, 1)); w.die = 1;
        assert.ok(B.move(w, 0, B.GOAL).win); assert.deepEqual([w.over, w.winner], [true, 0]);
    });
    await t('à 2, 3 et 4 joueurs les ordinateurs vont au bout ; le difficile (fort) bat nettement le facile', () => {
        for (const n of [3, 4]) { const s = B.create(n), R = L.rng('bn' + n); let g = 0; while (!s.over && g++ < 4000) { B.roll(s, R); if (s.phase !== 'move') continue; const m = B.bestMove(s, {level: ['facile', 'moyen', 'difficile'][s.turn % 3], rand: R}); assert.ok(B.move(s, m.k, m.to).ok); if (s.phase === 'place') assert.ok(B.place(s, B.bestPlace(s, {rand: R}))); } assert.ok(s.over, `${n} joueurs`); }
        let w = 0;
        for (let k = 0; k < 10; k++) {
            const s = B.create(2), R = L.rng('bk' + k), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; let g = 0;
            while (!s.over && g++ < 3000) { B.roll(s, R); if (s.phase !== 'move') continue; const m = B.bestMove(s, {level: lv[s.turn], rand: R}); B.move(s, m.k, m.to); if (s.phase === 'place') B.place(s, B.bestPlace(s, {level: lv[s.turn], rand: R})); }
            if (lv[s.winner] === 'difficile') w++;
        }
        assert.ok(w >= 8, `${w} / 10`);
    });

    console.log('🔥 Nim et Marienbad (moteur)');
    await t('jeu parfait = la théorie (ou exclusif des tas ; « qui prend la dernière perd » ; limite de 3 = tas modulo 4)', () => {
        const xr = h => h.reduce((a, b) => a ^ b, 0); const R = L.rng('nim');
        for (let k = 0; k < 400; k++) {
            const h = N.randomHeaps(R);
            assert.equal(N.wins(h, 0, false), xr(h) !== 0);
            const big = h.some(v => v > 1); assert.equal(N.wins(h, 0, true), big ? xr(h) !== 0 : h.filter(v => v === 1).length % 2 === 0);
            assert.equal(N.wins(h, 3, false), xr(h.map(v => v % 4)) !== 0);
        }
        assert.equal(N.wins([1, 3, 5, 7], 0, true), false, 'Marienbad : celui qui commence perd si l’autre joue bien');
    });
    await t('règles : un seul tas, au moins une, 3 au plus si choisi ; la dernière perd ou gagne', () => {
        const s = N.create({heaps: [1, 3], max: 3, misere: true});
        assert.equal(N.play(s, {h: 1, n: 4}), false); assert.equal(N.play(s, {h: 0, n: 0}), false);
        N.play(s, {h: 1, n: 3}); N.play(s, {h: 0, n: 1}); assert.deepEqual([s.over, s.winner], [true, 0], 'le joueur 1 a pris la dernière : il perd');
        const n = N.create({heaps: [2], misere: false}); N.play(n, {h: 0, n: 2}); assert.equal(n.winner, 0);
    });
    await t('l’ordinateur difficile (fort) ne perd jamais une position gagnante et bat nettement le facile', () => {
        let w = 0, games = 0;
        for (let k = 0; k < 40; k++) {
            const R = L.rng('nk' + k), s = N.create({heaps: N.randomHeaps(R), misere: k % 2 === 0, max: k % 5 === 0 ? 3 : 0}), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile'];
            const dif = lv.indexOf('difficile'); let winning = null;
            while (!s.over) { if (s.turn === dif && winning == null) winning = N.wins(s.heaps, s.max, s.misere); assert.ok(N.play(s, N.bestMove(s, {level: lv[s.turn], rand: R}))); }
            if (winning) assert.equal(s.winner, dif, 'une position gagnante n’est jamais perdue');
            games++; if (s.winner === dif) w++;
        }
        assert.ok(w >= 34, `${w} / ${games}`);
    });

    console.log('🔠 Mots sur la grille (moteur)');
    const T = M.dictSync(), isW = w => M.hasWord(T, w);
    await t('la grille bonus (dessin propre) est symétrique ; 100 jetons, 2 jokers ; dictionnaire sans accents', () => {
        for (let i = 0; i < M.N; i++) { const r = Math.floor(i / 15), c = i % 15; assert.equal(M.BONUS[i], M.BONUS[c * 15 + r]); assert.equal(M.BONUS[i], M.BONUS[(14 - r) * 15 + c]); }
        assert.equal(M.BONUS[M.CENTER], '*');
        assert.equal(Object.values(M.COUNTS).reduce((a, b) => a + b, 0), 100); assert.equal(M.COUNTS['?'], 2);
        const s = M.create(4, L.rng('sac')); assert.equal(s.racks.join('').length + s.bag.length, 100); assert.ok(s.racks.every(r => r.length === 7));
        assert.ok(T && T.size > 100000); assert.ok(['MAISON', 'ETE', 'ARBRE', 'FAMILLE', 'ECOLE'].every(isW)); assert.ok(!isW('QWYXEL'));
        assert.equal(M.norm('Éléonore'), 'ELEONORE'); assert.equal(M.norm('cœur'), 'COEUR');
    });
    await t('règles de pose : une ligne, sans trou, par l’étoile, toucher ; points, bonus, 50 de plus ; mots inconnus refusés', () => {
        const s = M.create(2, L.rng('p1')); s.racks[0] = 'CHATSEO';
        const at = (r, c) => r * 15 + c, tl = (word, r, c, dr = 0, dc = 1) => [...word].map((l, k) => ({i: at(r + dr * k, c + dc * k), l, blank: false}));
        assert.equal(M.check(s, tl('CHAT', 6, 4), isW).err, 'centre');
        assert.equal(M.check(s, [{i: at(7, 4), l: 'C'}, {i: at(8, 5), l: 'H'}], isW).err, 'ligne');
        assert.equal(M.check(s, [{i: at(7, 6), l: 'C'}, {i: at(7, 8), l: 'H'}], isW).err, 'trou');
        assert.equal(M.check(s, tl('HCTA', 7, 4), isW).err, 'mot');
        const r = M.check(s, tl('CHAT', 7, 4), isW); assert.ok(r.ok); assert.equal(r.score, (3 + 4 + 1 + 1) * 2, 'l’étoile double le mot');
        M.play(s, tl('CHAT', 7, 4), isW); assert.equal(s.scores[0], 18); assert.equal(s.racks[0].length, 7); assert.equal(s.turn, 1);
        s.racks[1] = 'SEOLRTE';
        assert.equal(M.check(s, tl('SE', 2, 2), isW).err, 'toucher');
        const r2 = M.check(s, [{i: at(7, 8), l: 'S'}], isW); assert.ok(r2.ok); assert.deepEqual(r2.words.map(w => w.w), ['CHATS']);
        const b = M.create(2, L.rng('p2')); b.racks[0] = 'MAISONS';
        const rb = M.check(b, tl('MAISONS', 7, 1), isW); assert.ok(rb.ok && rb.bingo); assert.equal(rb.score, (2 + 1 + 1 * 2 + 1 + 1 + 1 + 1) * 2 + 50, 'I sur lettre ×2, l’étoile double le mot, +50');
        const j = M.create(2, L.rng('p3')); j.racks[0] = 'C?AT';
        const rj = M.check(j, [{i: at(7, 6), l: 'C'}, {i: at(7, 7), l: 'H', blank: true}, {i: at(7, 8), l: 'A'}, {i: at(7, 9), l: 'T'}], isW); assert.ok(rj.ok); assert.equal(rj.score, (3 + 0 + 1 + 1) * 2, 'le joker vaut 0');
    });
    await t('le générateur de coups : chaque coup trouvé est juste (mêmes points que la vérification) et aucun coup d’une lettre ne manque', () => {
        for (let k = 0; k < 3; k++) {
            const R = L.rng('g' + k), s = M.create(2, R);
            for (let p = 0; p < 6; p++) { const m = M.bestMove(s, T, {level: 'moyen', rand: R}); if (m.kind === 'mot') M.play(s, m.tiles, isW); else M.pass(s); }
            if (k === 1) s.racks[s.turn] = s.racks[s.turn].slice(0, 6) + '?';
            const all = M.allMoves(s, T); assert.ok(all.length > 0);
            for (const m of all.slice(0, 400)) { const r = M.check(s, m.tiles, isW); assert.ok(r.ok, JSON.stringify(m.tiles)); assert.equal(r.score, m.score); }
            const keys = new Set(all.map(m => m.tiles.map(x => x.i + (x.blank ? x.l.toLowerCase() : x.l)).join(',')));
            for (let i = 0; i < 225; i++) if (s.board[i] === '.') for (const ch of new Set(s.racks[s.turn])) for (const l of ch === '?' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : ch) {
                const tile = {i, l, blank: ch === '?'}; if (M.check(s, [tile], isW).ok) assert.ok(keys.has(i + (tile.blank ? l.toLowerCase() : l)), `coup oublié ${i}${l}`);
            }
        }
    });
    await t('parties complètes : elles finissent, les points tombent juste ; le difficile (fort) bat nettement le facile', () => {
        for (let k = 0; k < 2; k++) {
            const R = L.rng('mg' + k), s = M.create(2, R), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; let g = 0;
            while (!s.over && g++ < 200) { const m = M.bestMove(s, T, {level: lv[s.turn], rand: R}); if (m.kind === 'mot') assert.ok(M.play(s, m.tiles, isW).ok); else if (m.kind === 'echange') { if (!M.exchange(s, m.letters, R)) M.pass(s); } else M.pass(s); }
            assert.ok(s.over);
            const d = lv.indexOf('difficile'); assert.ok(s.scores[d] > s.scores[1 - d] + 100, `${s.scores}`);
        }
        const e = M.create(2, L.rng('fin')); e.racks = ['AB', 'ZE']; M.finish(e, 'passes'); assert.deepEqual(e.scores, [-4, -11]); assert.equal(e.winner, 0);
    });

    await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    if (process.env.NO_BROWSER) { console.log('  (NO_BROWSER : partie navigateur sautée)'); return; }
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-plateau3-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$names = [['Jeanne','MAZAUD'],['Pierre','LACOMBE'],['Marie','DURAND'],['Louis','VALOMBRE'],['Anne','MAZAUD'],['Jean','LACOMBE'],['Rose','DURAND'],['Paul','VALOMBRE']];
foreach ($names as $i => $n) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute([$n[0], $n[1], $i % 2 ? 'male' : 'female', 'deceased']);
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Zorbak','QWYXEL','male','living')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Plimbo','KRAZUF','female','deceased',1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const browser = await pw.chromium.launch();
    const errors = [], posts = []; let watch = false;
    const hook = (page, tag) => {
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
    };
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('p3-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('p3-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
        const page = await ctx.newPage(); hook(page, `${lang || 'fr'} ${w}px`);
        await page.goto(base);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        return page;
    };
    const setupOn = async (page, key) => {
        if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
        await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
    };
    const game = page => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
    const startGame = async (page, key) => { await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(page); assert.equal(g.kind, key); return g; };
    // une condition écrite en texte devient une fonction : la règle de sécurité de l’app (CSP, sans « unsafe-eval ») refuse d’évaluer du texte à chaque essai
    const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(typeof fn === 'string' ? new Function(`return (${fn});`) : fn, arg, {timeout});
    const G = 'window.LCNDA_JEUX_FAMILLE._games()[0]';
    try {
        const page = await openPage();
        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'echecs', 'awale'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('⬡ hex 7 × 7 contre l’ordinateur : poser, il répond, ↶ ; prénoms d’ancêtres ; reprise après rechargement ; règles', async () => {
            await setupOn(page, 'hex'); await page.click('[data-jf-seg="size"][data-v="7"]'); await page.click('[data-jf-seg="fam"][data-v="prenoms"]');
            const g0 = await startGame(page, 'hex'); watch = true;
            assert.equal(g0.fams.length, 2); assert.ok(!g0.fams.some(a => /Zorbak|Plimbo/.test(a.name)), 'jamais un vivant ni une fiche confidentielle');
            assert.equal(await page.$$eval('.jx-board [data-r]', l => l.length), 49);
            await page.click('.jx-board [data-r="0"][data-c="0"]');
            await until(page, `${G}.moves.length >= 2`);
            await page.click('[data-jp-undo]'); await until(page, `${G}.moves.length === 0`);
            await page.click('.jx-board [data-r="1"][data-c="5"]'); await until(page, `${G}.moves.length >= 2`);
            const id = (await game(page)).id, snap = JSON.stringify((await game(page)).moves);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('hex'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jx-board');
            assert.equal(JSON.stringify((await game(page)).moves), snap, 'la même partie');
            assert.equal(await page.$$eval('.jx-board .is-p0, .jx-board .is-p1', l => l.length), JSON.parse(snap).filter(m => m >= 0).length);
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /gâteau/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            if (shots) await page.screenshot({path: path.join(shots, 'hex.png'), fullPage: true});
            watch = false;
        });
        await t('⬢ fanorona à deux : la double prise demande « approche ou éloignement », les pions pris disparaissent, ↶', async () => {
            await setupOn(page, 'fanorona'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'fanorona'); watch = true;
            assert.equal(await page.$$eval('.jfa-board .jfa-pc', l => l.length), 44);
            await page.click('.jfa-board [data-i="21"]'); await page.click('.jfa-board [data-i="22"]');
            await page.waitForSelector('[data-jfa-kind="a"]'); await page.click('[data-jfa-kind="a"]');
            await until(page, `${G}.s.b[23] === -1 && ${G}.s.b[22] === 0`);
            const g = await game(page); assert.equal(F.count(g.s, 1), 21);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.b[23] === 1 && ${G}.s.b[21] === 0`);
            if (shots) await page.screenshot({path: path.join(shots, 'fanorona.png'), fullPage: true});
            watch = false;
        });
        await t('🚧 course à 3 (une personne, deux ordinateurs) : lancer, avancer, les ordinateurs jouent, rien ne se perd', async () => {
            await setupOn(page, 'barricades'); await page.click('[data-jf-padd]');
            await startGame(page, 'barricades'); watch = true;
            assert.equal(await page.$$eval('.jbr-board .jbr-bar', l => l.length), 8);
            for (let k = 0; k < 3; k++) {
                await until(page, `${G}.s.turn === 0 && ${G}.s.phase === 'roll' || ${G}.s.over`, null, 20000);
                if ((await game(page)).s.over) break;
                await page.click('[data-jbr-roll]');
                const g = await game(page);
                if (g.s.phase === 'move') {
                    const m = await page.evaluate(() => window.LCNDA_BARRICADES.moves(window.LCNDA_JEUX_FAMILLE._games()[0].s)[0]);
                    const from = g.s.pawns[0][m.k];
                    if (!await page.$('.jbr-board .is-to')) await page.click(`.jbr-board [data-pt="${from < 0 ? B.HOMES[g.s.seats[0]] : from}"]`);
                    await page.waitForSelector('.jbr-board .is-to'); await page.click(`.jbr-board [data-pt="${m.to}"]`);
                    { const s2 = (await game(page)).s; if (s2.phase === 'place' && s2.turn === 0) await page.click('.jbr-board .is-spot'); }
                }
                const s = (await game(page)).s; assert.equal(s.bars.length + (s.phase === 'place' ? 1 : 0), 8); assert.equal(s.pawns.flat().length, 15);
            }
            if (shots) await page.screenshot({path: path.join(shots, 'barricades.png'), fullPage: true});
            watch = false;
        });
        await t('🔥 nim contre l’ordinateur : choisir des allumettes, « Prendre », il répond ; 💡 conseil', async () => {
            await setupOn(page, 'nim'); await startGame(page, 'nim'); watch = true;
            assert.equal(await page.$$eval('.jni-board .jni-m', l => l.length), 16);
            await page.click('.jni-board [data-h="3"][data-k="4"]'); await page.waitForSelector('[data-jni-take]');
            await page.click('[data-jni-take]');
            await until(page, `${G}.s.moves.length >= 2 || ${G}.s.over`);
            assert.deepEqual((await game(page)).s.moves[0], {h: 3, n: 3, p: 0});
            await page.click('[data-jp-hint]'); assert.equal((await game(page)).hintsLeft, 2);
            if (shots) await page.screenshot({path: path.join(shots, 'nim.png'), fullPage: true});
            watch = false;
        });
        await t('🔠 mots sur la grille contre l’ordinateur : poser un mot, ses points, l’ordinateur répond ; les noms de l’arbre comptent (jamais un vivant ni une fiche confidentielle)', async () => {
            await setupOn(page, 'motsgrille'); await startGame(page, 'motsgrille'); watch = true;
            await page.evaluate(() => window.LCNDA_MOTS_GRILLE.loadDict());
            await until(page, () => !/Chargement/.test(document.querySelector('.goose-status')?.textContent || ''));
            // une position connue : le joueur 0 a « MAZAUDE » sur un plateau vide
            const id = (await game(page)).id;
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await page.evaluate(() => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; g.s.racks[0] = 'MAZAUDE'; g.s.turn = 0; window.LCNDA_JEUX_FAMILLE._write(g); });
            await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jmg-board');
            await until(page, () => !/Chargement/.test(document.querySelector('.goose-status')?.textContent || ''));
            // toucher la première case, puis les lettres : elles se posent l'une après l'autre vers la droite
            const putWord = async (word, at) => {
                await page.click(`.jmg-board [data-i="${at}"]`);
                for (const l of word) { const free = await page.$$eval('.jmg-rack [data-k]', (bs, ch) => bs.filter(b => !b.classList.contains('is-used') && b.textContent.startsWith(ch)).map(b => b.dataset.k), l); assert.ok(free.length, l); await page.click(`.jmg-rack [data-k="${free[0]}"]`); }
                assert.equal(await page.$$eval('.jmg-board .is-new', l => l.length), word.length);
            };
            await putWord('MAZAUD', 7 * 15 + 5);
            await page.waitForSelector('[data-jmg-play]:not([disabled])');
            assert.match(await page.textContent('[data-jmg-play]'), /points/);
            await page.click('[data-jmg-play]');
            await until(page, `${G}.s.scores[0] > 0`);
            assert.equal((await game(page)).s.board.slice(110, 116), 'MAZAUD');
            await until(page, `${G}.s.turn === 0 && ${G}.s.ply >= 2`, null, 20000);
            // un nom d'une personne vivante ou d'une fiche confidentielle ne compte pas
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await page.evaluate(() => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; g.s.board = '.'.repeat(225); g.s.racks[0] = 'QWYXELA'; g.s.turn = 0; window.LCNDA_JEUX_FAMILLE._write(g); });
            await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jmg-board');
            await putWord('QWYXEL', 7 * 15 + 4);
            assert.ok(await page.$('[data-jmg-play][disabled]'), 'QWYXEL (une personne vivante) n’est pas un mot');
            assert.match(await page.textContent('.jmg-err'), /QWYXEL/);
            await page.click('[data-jmg-back]'); assert.equal(await page.$$eval('.jmg-board .is-new', l => l.length), 0);
            if (shots) await page.screenshot({path: path.join(shots, 'motsgrille.png'), fullPage: true});
            watch = false;
        });
        await t('🔠 à deux personnes sur le même écran : les lettres restent cachées jusqu’à « 👀 Voir mes lettres » ; au clavier', async () => {
            await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
            await page.click('[data-jf-new]').catch(() => {}); await setupOn(page, 'motsgrille'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'motsgrille'); watch = true;
            assert.ok(await page.$('[data-jmg-show]')); assert.equal(await page.$('.jmg-rack'), null, 'lettres cachées');
            await page.click('[data-jmg-show]'); await page.waitForSelector('.jmg-rack');
            const rack = (await game(page)).s.racks[(await game(page)).s.turn];
            await page.click(`.jmg-board [data-i="${7 * 15 + 7}"]`);
            await page.keyboard.press(rack[0] === '?' ? 'E' : rack[0]);
            assert.equal(await page.$$eval('.jmg-board .is-new', l => l.length), 1, 'une lettre tapée au clavier');
            await page.keyboard.press('Backspace'); assert.equal(await page.$$eval('.jmg-board .is-new', l => l.length), 0);
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('390 px, clair puis sombre : préparation et parties sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of KEYS) {
                    await page.click('[data-jf-new]').catch(() => {}); await page.waitForTimeout(150);
                    await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                    await setupOn(page, k);
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${theme} ${k} préparation : ${o1}px de trop`);
                    await startGame(page, k); await page.waitForTimeout(300);
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
        });
        await page.context().close();
        await t('en anglais : les 5 préparations et parties n’ont presque plus de français', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jp2-badge, .jmg-log, .jmg-board, .jmg-rack';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of KEYS) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                await setupOn(en, k); let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await startGame(en, k); await en.waitForTimeout(400); left = (await texts()).filter(isFr).filter(s => !/Joueur \d/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
            }
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('hex'), null, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); }
                await kp.click('.jni-board [data-h="0"][data-k="0"]').catch(() => {});
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
