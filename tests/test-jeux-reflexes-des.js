'use strict';
/**
 * Test du lot « réflexes et dés » : 📦 Les cartons qui tombent, ✉️ Le serpent du facteur, 🧱 Le mur de briques (app-jeu-reflexes*.js),
 * 🎲 Les dés menteurs, 📦 Ferme la boîte (app-jeu-des3*.js), ⚪ Le jacquet (app-jeu-jacquet-moteur.js, écran du backgammon),
 * 🔴 l'ordinateur « fort » du quatre en ligne (app-jeu-quatre-moteur.js, dans le Morpion) et le go 19 × 19 (app-jeu-go-moteur.js).
 *     node tests/test-jeux-reflexes-des.js
 * Sans navigateur : les règles de chaque moteur, des parties entières jouées par l'ordinateur, les niveaux (le difficile bat le facile),
 * jamais un nom ou une photo d'une personne vivante ou confidentielle, et chaque texte traduit dans les 7 langues.
 * (L'essai dans le navigateur, 390 px clair et sombre, est fait à part avec tests/prendre-depuis-seed.js.)
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

global.window = global;
global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}, body: {classList: {contains: () => false}}, documentElement: {classList: {contains: () => false}}};
const L = require('../assets/js/app-jeu-famille-logique.js');
global.LCNDA_JEUX_LOGIQUE = global.LCNDA_JEUX_LOGIQUE || L;
const R = require('../assets/js/app-jeu-reflexes-moteur.js');
const D = require('../assets/js/app-jeu-des3-moteur.js');
const B = require('../assets/js/app-jeu-backgammon-moteur.js'); global.LCNDA_BACKGAMMON = B;
const JQ = require('../assets/js/app-jeu-jacquet-moteur.js');
const Q = require('../assets/js/app-jeu-quatre-moteur.js');
const G = require('../assets/js/app-jeu-go-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

(async () => {
    console.log('📦 Les cartons qui tombent');
    const C = R.cartons;
    await t('7 formes de 4 cases, 4 positions chacune ; un sac de 7 donne chaque forme une fois', () => {
        for (let k = 1; k <= 7; k++) for (let r = 0; r < 4; r++) assert.equal(C.cells(k, r).length, 4);
        const s = C.start({w: 10, h: 20}, L.rng('sac')); const seen = new Set([s.cur.t]);
        for (let i = 0; i < 6; i++) { C.drop(s, L.rng('sac' + i)); seen.add(s.cur.t); }
        assert.equal(seen.size, 7);
    });
    await t('une ligne pleine disparaît et rapporte 100 × le niveau ; 4 lignes d’un coup 800', () => {
        const s = C.start({w: 10, h: 20}, L.rng('l'));
        for (let x = 0; x < 9; x++) s.g[19 * 10 + x] = 1; // la dernière ligne, sauf la colonne 9
        s.cur = {t: 1, r: 1, x: 7, y: 0, lab: 0}; // la barre debout, colonne 9 (boîte de 4 : colonne 2 de la boîte)
        while (!C.fits(s, 1, 1, s.cur.x, s.cur.y) && s.cur.x > 0) s.cur.x--;
        const before = s.score, lines = s.lines;
        // on pousse la barre tout à droite
        while (C.move(s, 1));
        C.drop(s, L.rng('l2'));
        assert.equal(s.lines, lines + 1, 'une ligne');
        assert.ok(s.score - before >= 100, `${s.score - before}`);
        assert.equal(C.LINE_PTS[4], 800);
    });
    await t('le carton ne sort pas des murs ; la réserve ne sert qu’une fois par carton', () => {
        const s = C.start({w: 10, h: 20, hold: true}, L.rng('m'));
        for (let i = 0; i < 20; i++) C.move(s, -1);
        assert.ok(C.cells(s.cur.t, s.cur.r).every(([, dx]) => s.cur.x + dx >= 0));
        assert.ok(C.hold(s, L.rng('h')));
        assert.equal(C.hold(s, L.rng('h2')), false);
    });
    await t('une partie jouée par l’ordinateur des essais : des lignes, puis la fin quand la réserve est pleine', () => {
        const rnd = L.rng('auto'); const s = C.start({w: 10, h: 20, level: 1}, rnd); let n = 0;
        while (!s.over && n++ < 400) { const b = C.auto(s); while (s.cur.r !== b.r && C.rotate(s, 1)); let k = 0; while (s.cur.x < b.x && k++ < 20) C.move(s, 1); while (s.cur.x > b.x && k++ < 40) C.move(s, -1); C.drop(s, rnd); }
        assert.ok(s.lines >= 20, `${s.lines} lignes`);
        assert.ok(s.level >= 2);
        const f = C.start({w: 8, h: 16}, L.rng('f')); let g = 0; while (!f.over && g++ < 200) C.drop(f, L.rng('f' + g));
        assert.ok(f.over, 'la réserve finit par déborder');
    });
    await t('la vitesse de chute augmente avec le niveau et ralentit en mode lent', () => {
        assert.ok(C.gravityMs(1) > C.gravityMs(5));
        assert.ok(C.gravityMs(3, true) > C.gravityMs(3));
    });

    console.log('✉️ Le serpent du facteur');
    const F = R.facteur;
    await t('les lettres du nom, sans accents ; on les ramasse dans l’ordre et le facteur grandit', () => {
        assert.equal(F.letters('Marie-Anne DURAND'), 'MARIEANNEDURAND');
        assert.equal(F.letters('Élise LACOMBE'), 'ELISELACOMBE');
        const s = F.create({w: 16, h: 16, words: ['Jean DURAND']}, L.rng('s'));
        let guard = 0; const len0 = s.snakes[0].body.length;
        while (s.done < 1 && !s.over && guard++ < 5000) { const d = F.auto(s, 0); if (d) F.turn(s, 0, d); F.step(s, L.rng('st' + guard)); }
        assert.equal(s.done, 1, 'un nom complet');
        assert.ok(s.snakes[0].body.length >= len0 + 'JEANDURAND'.length);
    });
    await t('demi-tour refusé ; un mur ou sa propre queue arrêtent la partie ; sans murs on passe d’un bord à l’autre', () => {
        const s = F.create({w: 10, h: 10}, L.rng('m'));
        assert.equal(F.turn(s, 0, 'left'), false);
        let g = 0; while (!s.over && g++ < 30) F.step(s, L.rng('x'));
        assert.ok(s.over, 'le mur');
        const w = F.create({w: 10, h: 10, walls: false, decoys: 0}, L.rng('m')); w.items = [];
        for (let i = 0; i < 25; i++) { F.step(w, L.rng('y')); w.items = []; }
        assert.ok(!w.over, 'sans murs');
        const q = F.create({w: 12, h: 12}, L.rng('q')); q.snakes[0].body = [[5, 5], [4, 5], [3, 5], [3, 4], [4, 4], [5, 4], [6, 4]]; q.items = [];
        F.turn(q, 0, 'up'); F.step(q, L.rng('z'));
        assert.ok(q.over, 'il se mord');
    });
    await t('une lettre piège raccourcit ; à deux, celui qui se cogne perd', () => {
        const s = F.create({w: 16, h: 16, decoys: 2}, L.rng('p'));
        assert.equal(s.items.filter(i => !i.ok).length, 2);
        const sn = s.snakes[0]; sn.body = [[5, 5], [4, 5], [3, 5], [2, 5], [1, 5]]; sn.dir = 'right';
        s.items = [{x: 6, y: 5, l: 'Z', ok: false}];
        F.step(s, L.rng('p2'));
        assert.equal(sn.body.length, 4);
        const d = F.create({w: 16, h: 16, players: 2}, L.rng('d'));
        d.snakes[0].body = [[15, 2], [14, 2], [13, 2]]; d.snakes[0].dir = 'right'; d.items = [];
        F.step(d, L.rng('d2'));
        assert.ok(d.over); assert.equal(d.winner, 1);
    });

    console.log('🧱 Le mur de briques');
    const BR = R.briques;
    await t('la balle casse des briques, rebondit, se perd sous la raquette ; tout cassé = gagné', () => {
        const s = BR.create({rows: 4, speed: 2, lives: 3});
        assert.equal(s.left, 32);
        BR.launch(s, L.rng('b'));
        let broke = 0, n = 0;
        while (!s.over && n++ < 400000) { BR.paddle(s, s.ball.x + Math.sin(n / 37) * s.paddle.w * 0.4); const o = BR.step(s, 1 / 60); broke += o.broke; if (s.ball.stuck) BR.launch(s, L.rng('b' + n)); }
        assert.ok(s.won, `gagné (${s.left} restantes)`); assert.equal(BR.revealed(s), 1);
        const l = BR.create({rows: 4, lives: 2}); BR.launch(l, L.rng('l')); BR.paddle(l, 10); let k = 0;
        while (!l.over && k++ < 20000) { BR.paddle(l, l.ball.x > 240 ? 20 : 460); BR.step(l, 1 / 60); if (l.ball.stuck) BR.launch(l, L.rng('l' + k)); }
        assert.ok(l.over && !l.won && l.lives === 0, 'perdu');
    });
    await t('briques solides : deux coups ; mode lent plus lent', () => {
        const s = BR.create({rows: 4, tough: true});
        assert.equal(s.bricks.filter(b => b.hp === 2).length, 16);
        assert.ok(BR.speed(3, true) < BR.speed(3));
    });

    console.log('🎲 Les dés menteurs');
    const M = D.menteurs;
    await t('les annonces montent ; « Menteur ! » fait perdre un dé au bon joueur ; les 1 jokers', () => {
        const s = M.create(3, {dice: 5}); M.roll(s, L.rng('r'));
        assert.ok(M.bid(s, 2, 3)); assert.equal(M.canBid(s, 2, 3), false); assert.equal(M.canBid(s, 2, 2), false); assert.ok(M.canBid(s, 2, 4)); assert.ok(M.canBid(s, 3, 2));
        assert.equal(M.canBid(s, 3, 1), false, 'pas d’annonce de 1 avec les jokers');
        s.cups = [[1, 3, 3, 5, 6], [2, 2, 4, 4, 6], [1, 1, 5, 5, 5]];
        assert.equal(M.countFace(s, 3), 5);
        M.bid(s, 6, 3); // vrai : il y en a 5 ? non → faux
        const rv = M.call(s);
        assert.equal(rv.actual, 5); assert.equal(rv.truth, false); assert.equal(rv.loser, 1);
        assert.equal(s.count[1], 4);
        const n = M.create(2, {dice: 3, wild: false}); M.roll(n, L.rng('n')); n.cups = [[1, 1, 2], [1, 3, 4]];
        assert.equal(M.countFace(n, 1), 3); M.bid(n, 3, 1); const r2 = M.call(n); assert.equal(r2.truth, true); assert.equal(r2.loser, 1);
    });
    await t('des parties entières, de 2 à 6 joueurs, jouées par l’ordinateur ; le difficile bat le facile', () => {
        for (let n = 2; n <= 6; n++) {
            const s = M.create(n, {dice: 3}); const rnd = L.rng('g' + n); let g = 0;
            while (!s.over && g++ < 5000) { if (s.phase !== 'bid') M.roll(s, rnd); else M.ai(s, 'moyen', rnd); }
            assert.ok(s.over && s.winner >= 0, `${n} joueurs`);
        }
        let w = 0;
        for (let i = 0; i < 60; i++) {
            const lv = i % 2 ? ['facile', 'difficile'] : ['difficile', 'facile'];
            const s = M.create(2, {dice: 5, starter: i % 2}); const rnd = L.rng('h' + i); let g = 0;
            while (!s.over && g++ < 5000) { if (s.phase !== 'bid') M.roll(s, rnd); else M.ai(s, lv[s.turn], rnd); }
            if (lv[s.winner] === 'difficile') w++;
        }
        assert.ok(w >= 42, `${w}/60`);
    });

    console.log('📦 Ferme la boîte');
    const BX = D.boite;
    await t('abaisser des volets qui font le lancer ; un mauvais choix refusé ; fin du tour quand rien ne va', () => {
        const s = BX.create(1, {top: 9});
        let k = 0; const fixed = () => [0.5, 0.2][k++ % 2]; // dés 4 et 2
        BX.roll(s, fixed); assert.deepEqual(s.dice, [4, 2]);
        assert.equal(BX.shut(s, [5]), false); assert.ok(BX.shut(s, [5, 1]));
        assert.equal(s.tiles[5], false); assert.equal(s.tiles[1], false);
        assert.deepEqual(BX.combos([1, 2, 3, 4], 5), [[1, 4], [2, 3]]);
        // tout fermé sauf 9 : un lancer de 2 ne va pas → fin, 9 points
        const e = BX.create(1, {top: 9}); for (let i = 1; i <= 8; i++) e.tiles[i] = false; e.phase = 'roll';
        BX.roll(e, () => 0.01); assert.ok(e.over); assert.equal(e.totals[0], 9);
    });
    await t('un seul dé permis quand il ne reste que des volets de 6 ou moins ; 1 à 12 ; manches', () => {
        const s = BX.create(2, {top: 12, rounds: 3}); assert.equal(s.tiles.length, 13);
        assert.equal(BX.canOne(s), false); for (let i = 7; i <= 12; i++) s.tiles[i] = false; assert.ok(BX.canOne(s));
        const g = BX.create(3, {rounds: 3}); const rnd = L.rng('m'); let n = 0;
        while (!g.over && n++ < 200) BX.aiTurn(g, 'moyen', rnd);
        assert.ok(g.over); assert.equal(g.roundNo, 3); assert.ok(g.winners.length >= 1);
    });
    await t('l’ordinateur difficile laisse moins de points que le facile', () => {
        const avg = lv => { let tot = 0; for (let i = 0; i < 150; i++) { const s = BX.create(1); BX.aiTurn(s, lv, L.rng(lv + i)); tot += s.totals[0]; } return tot / 150; };
        const f = avg('facile'), d = avg('difficile');
        assert.ok(d < f - 3, `facile ${f.toFixed(1)}, difficile ${d.toFixed(1)}`);
    });

    console.log('⚪ Le jacquet');
    await t('départ : 15 dames sur la tête ; jamais sur une flèche adverse ; une seule dame quitte la tête par tour', () => {
        const s = JQ.create({}); JQ.openingRoll(s, L.rng('o'));
        const own = p => s.b.reduce((a, v) => a + (p === 0 ? Math.max(0, v) : Math.max(0, -v)), 0);
        assert.equal(own(0), 15); assert.equal(own(1), 15);
        assert.equal(s.b[23], 15); assert.equal(s.b[11], -15);
        const rnd = L.rng('p'); let turns = 0, maxHead = 0;
        while (JQ.winner(s) < 0 && turns++ < 3000) {
            if (!s.dice.length) JQ.roll(s, rnd);
            const p = s.turn, head = p === 0 ? 23 : 11, before = Math.abs(s.b[head]);
            for (const m of JQ.aiSteps(JQ.clone(s), 'moyen', rnd)) {
                const to = m.to;
                if (to !== JQ.OFF && to >= 0) { const v = s.b[to]; assert.ok(p === 0 ? v >= 0 : v <= 0, 'jamais sur une dame adverse'); }
                assert.ok(JQ.play(s, m));
            }
            const left = before - Math.abs(s.b[head]); if (!s.firstTurn) maxHead = Math.max(maxHead, left);
            JQ.endTurn(s);
        }
        assert.ok(JQ.winner(s) >= 0, 'la partie se finit');
        assert.ok(maxHead <= 2, `au plus deux dames de la tête (${maxHead})`);
        assert.equal(JQ.canDouble(s), false, 'pas de videau');
    });
    await t('l’ordinateur moyen bat souvent le facile ; option courrier', () => {
        let w = 0;
        for (let i = 0; i < 8; i++) {
            const lv = i % 2 ? ['moyen', 'facile'] : ['facile', 'moyen'], s = JQ.create({courrier: i >= 6}), rnd = L.rng('j' + i); JQ.openingRoll(s, rnd); let n = 0;
            while (JQ.winner(s) < 0 && n++ < 3000) { if (!s.dice.length) JQ.roll(s, rnd); for (const m of JQ.aiSteps(JQ.clone(s), lv[s.turn], rnd)) assert.ok(JQ.play(s, m)); JQ.endTurn(s); }
            if (lv[JQ.winner(s)] === 'moyen') w++;
        }
        assert.ok(w >= 5, `${w}/8`);
    });

    console.log('🔴 Quatre en ligne fort');
    const empty = () => Array.from({length: 6}, () => Array(7).fill(-1));
    const drop = (b, c, p) => { for (let r = 5; r >= 0; r--) if (b[r][c] < 0) { b[r][c] = p; return r; } return -1; };
    await t('il gagne quand il peut, bloque la menace, ouvre au centre', () => {
        const b = empty(); assert.deepEqual(Q.bestMove(b, 0, {k: 4, diag: true, timeMs: 100}), [5, 3]);
        const w = empty(); [0, 1, 2].forEach(c => drop(w, c, 0)); [0, 1, 2].forEach(c => drop(w, c, 1));
        assert.deepEqual(Q.bestMove(w, 0, {k: 4, diag: true, timeMs: 100}), [5, 3], 'gagne');
        assert.deepEqual(Q.bestMove(w, 1, {k: 4, diag: true, timeMs: 100}), [5, 3], 'bloque');
    });
    await t('il bat l’ordinateur moyen du morpion', () => {
        const morpionAI = L.morpionAI; let wins = 0;
        for (let i = 0; i < 4; i++) {
            const b = L.emptyBoard(6, 7); let turn = i % 2, moves = 0, win = -1;
            while (moves < 42 && win < 0) {
                const m = turn === 0 ? Q.bestMove(b, 0, {k: 4, diag: true, timeMs: 120}) : morpionAI(b, 1, {k: 4, gravity: true, diag: true, level: 'moyen', players: 2});
                b[m[0]][m[1]] = turn; moves++;
                if (L.morpionLine(b, m[0], m[1], 4, true)) win = turn;
                turn = 1 - turn;
            }
            if (win === 0) wins++;
        }
        assert.ok(wins >= 3, `${wins}/4`);
    });

    console.log('⚫ Go 19 × 19');
    await t('le goban 19 × 19 existe, l’ordinateur y joue vite et légalement', () => {
        assert.ok(G.SIZES.includes(19));
        const s = G.create(19); const rnd = L.rng('go'); const t0 = Date.now();
        for (let i = 0; i < 30; i++) { const m = G.bestMove(s, {level: 'difficile', rand: rnd}).move; if (m < 0) { G.play(s, -1); continue; } assert.ok(G.isLegal(s, m)); G.play(s, m); }
        assert.ok(Date.now() - t0 < 15000, `${Date.now() - t0} ms`);
        assert.ok(G.candidates(G.create(19)).length > 0);
    });

    console.log('Vie privée');
    // les écrans, avec un cadre minimal : jamais un vivant ni une fiche confidentielle dans les noms et les photos
    const defs = {};
    global.LCNDA_JEUX_FAMILLE = {register: d => { defs[d.key] = d; }, loadData: async () => DATA, cardBack: {fromMedia: () => null}};
    global.LCNDA_JEUX_PLATEAU = {calm: () => false, cleanAi: v => v, levelSelect: () => '', records: {add: () => ({}), html: () => ''}};
    global.LCNDA_JEUX_PLATEAU2 = {famClean: v => v, famField: () => '', famPick: async () => [], famBadge: () => '', dieSvg: () => ''};
    global.requestAnimationFrame = () => 0; global.cancelAnimationFrame = () => {};
    const DATA = {
        persons: [
            {id: 1, first: 'Jeanne', last: 'MAZAUD', dy: 1890, photo: 'media/jeanne.jpg'},
            {id: 2, first: 'Paul', last: 'VALOMBRE', living: true, photo: 'media/paul.jpg'},
            {id: 3, first: 'Lucie', last: 'DURAND', priv: true, dy: 1950, photo: 'media/lucie.jpg'},
            {id: 4, first: 'Pierre', last: 'LACOMBE', dy: 1901},
            {id: 5, first: 'Rose', last: 'LACOMBE', dy: 1932},
        ],
        media: [
            {id: 10, src: 'media/noces.jpg', title: 'Les noces', people: [1, 4]},
            {id: 11, src: 'media/vivant.jpg', title: 'Avec Paul', people: [1, 2]},
            {id: 12, src: 'media/secret.jpg', title: 'Lucie', people: [3]},
        ],
    };
    require('../assets/js/app-jeu-reflexes.js');
    require('../assets/js/app-jeu-des3.js');
    await t('les jeux sont enregistrés', () => assert.deepEqual(['tombent', 'facteur', 'briques', 'menteurs', 'boite', 'jacquet'].filter(k => !defs[k]), []));
    await t('les photos du mur : seulement les médias où toutes les personnes sont décédées et non confidentielles', () => {
        const U = global.LCNDA_JRX_UI;
        assert.deepEqual(U.photosOk(DATA).map(m => m.src), ['media/noces.jpg']);
        assert.ok(U.photoBad(DATA, 'media/vivant.jpg')); assert.ok(U.photoBad(DATA, 'media/secret.jpg')); assert.ok(U.photoBad(DATA, 'media/paul.jpg'));
        assert.equal(U.photoBad(DATA, 'media/noces.jpg'), false);
    });
    await t('une photo vivante enregistrée dans les réglages est refusée au lancement', async () => {
        const c = {...defs.briques.defaults(), seed: 's1', photo: {id: 11, src: 'media/vivant.jpg', title: 'x'}};
        const g = await defs.briques.start(c, {});
        assert.equal(g.photo.src, 'media/noces.jpg');
    });
    await t('les noms des étiquettes et du facteur viennent de la liste du jeu (déjà sans vivants) ; noms fictifs sinon', () => {
        // la liste du jeu (L.pool) retire déjà les vivants et les confidentiels : on la simule
        const pool = DATA.persons.filter(p => !p.living && !p.priv && !p.mem);
        const c = {...defs.facteur.defaults(), seed: 'n1', players: [{name: 'A'}]};
        const g = defs.facteur.start(c, {people: pool});
        assert.ok(g.names.every(n => !/VALOMBRE|Lucie/.test(n)), g.names.join(', '));
        const e = defs.facteur.start(c, {people: []});
        assert.ok(e.names.length >= 3 && e.names.every(n => /MAZAUD|LACOMBE|DURAND|VALOMBRE/.test(n)));
        assert.ok(L.pool, 'la liste du jeu');
    });
    await t('il faut au moins une personne pour jouer aux dés ; le jacquet se joue à deux', async () => {
        const c = {...defs.menteurs.defaults(), seed: 'x', players: [{ai: 'moyen'}, {ai: 'facile'}]};
        assert.ok((await defs.menteurs.start(c, {})).error);
        const h = {...defs.boite.defaults(), seed: 'y', players: [{ai: ''}]};
        const g = await defs.boite.start(h, {}); assert.ok(g.s && !g.error);
        assert.deepEqual([defs.jacquet.players.min, defs.jacquet.players.max], [2, 2]);
    });

    console.log('Traductions');
    const X = require('../scripts/i18n-extract.js'), LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    const FILES = ['app-jeu-reflexes.js', 'app-jeu-des3.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
    const un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    await t('chaque texte des nouveaux écrans (et du go, du morpion fort) a sa traduction dans les 7 langues', () => {
        const extra = ['🔴 Quatre en ligne fort', '🤖 Ordinateur fort (avec la gravité, à deux)', 'Le grand goban 19 × 19', 'Agrandir', 'Voir tout le goban', 'la marche (×2)',
            'L’ordinateur reste un débutant (environ 25 à 20 kyu) : bon pour apprendre, vite battu par un joueur de club.', 'Petites cases : touche deux fois pour poser une pierre.'];
        for (const l of LANGS) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rp = /\bplural\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rp.exec(src))) { const s = un(m[1]); if (!dict[s] || typeof dict[s] !== 'object') miss.push(`${path.basename(f)} pluriel ${s}`); }
                // les choix des radios et des cases : [valeur, 'titre', '✓ … · ✗ …']
                for (const mm of src.matchAll(/\[\s*-?\d+\s*,\s*'((?:[^'\\]|\\.)*)'\s*,\s*'((?:[^'\\]|\\.)*)'\s*\]/g)) [mm[1], mm[2]].forEach(s => { s = un(s); if (dict[s] == null) miss.push(s); });
                for (const mm of src.matchAll(/\b(?:radios|tog)\([^,]*,\s*(?:c\.\w+,\s*)?'((?:[^'\\]|\\.)*)'/g)) { const s = un(mm[1]); if (dict[s] == null) miss.push(s); }
                for (const key of ['short', 'label', 'title', 'desc', 'rulesHint', 'namePh', 'eyebrow', 'fieldsTitle']) for (const mm of src.matchAll(new RegExp(key + ": '((?:[^'\\\\]|\\\\.)*)'", 'g'))) if (dict[un(mm[1])] == null) miss.push(un(mm[1]));
            }
            extra.forEach(x => { if (dict[x] == null) miss.push(x); });
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
        }
    });
    await t('le fichier de traductions a son en-tête et 8 colonnes partout', () => {
        const lines = fs.readFileSync(path.join(__dirname, '..', 'assets/i18n/src/jeux-reflexes-des.tsv'), 'utf8').split('\n');
        assert.equal(lines[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        lines.slice(1).filter(l => l && !l.startsWith('#')).forEach(l => assert.equal(l.split('¦').length, 8, l.slice(0, 60)));
    });

    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();
