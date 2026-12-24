'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 jeux de défis de la page Jeu : 📦 Pousse-cartons des archives, 🟫 Pentominos, 🔵 Symboles à repérer,
 * 🔢 Le compte est bon, ✏️ Mots en grille.
 *     node tests/test-jeux-defis.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 : sans navigateur)
 * 1. Les moteurs sans écran (require) : pousse-cartons (les 20 premiers niveaux résolus par le solveur et rejoués jusqu'à la victoire ;
 *    les 480 suivants, app-jeu-defis-niveaux.js : lus, solution gardée rejouée jusqu'à la victoire, pas de doublon même tourné ou
 *    retourné, de plus en plus durs par palier, 💡 depuis le départ et en route, vite ; identifiants stables : les anciens records
 *    « n0…n259 » et parties « lv » visent toujours le même niveau, dans le même palier ; règles de poussée, cases perdues, indice) ; pentominos (les 63 positions, rotation et retournement, les 4 rectangles remplis par
 *    le solveur, impossible détecté) ; symboles (plan projectif d'ordre 3, 5, 7 : deux cartes = un seul symbole commun) ;
 *    le compte est bon (opérations permises, solveur exact et vérifié, le plus proche, points) ; mots en grille (grille juste :
 *    chaque mot se lit, chaque suite de lettres est un mot, tout se croise ; mots de tous les jours).
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 5 jeux dans « Jeu ▾ », une partie de chacun
 *    (clavier, souris, ↶, 💡, règles, record, ordinateur qui répond), jamais un vivant ni une fiche confidentielle, partie gardée
 *    et reprise, aucun POST, kiosque, 390 px clair et sombre sans débordement, anglais, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const D = require('../assets/js/app-jeu-defis-moteur.js');
require('../assets/js/app-jeu-defis-niveaux.js'); // les niveaux 21 et plus (ajoutés à D.soko)

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

(async () => {
    const S = D.soko, P = D.pento, Y = D.sym, C = D.compte, G = D.grille;
    console.log('📦 Pousse-cartons (moteur)');
    await t('les 20 premiers niveaux : autant de cartons que d’emplacements, tous résolus par le solveur et rejoués jusqu’à la victoire', () => {
        assert.ok(S.count >= 560, `${S.count} niveaux`); assert.equal(S.count, S.LEVELS.length);
        S.LEVELS.slice(0, 20).forEach((lv, i) => {
            const s = S.parse(lv); assert.equal(s.boxes.length, S.goals(s).length, `niveau ${i + 1}`); assert.ok(s.p >= 0); assert.equal(S.won(s), false, `niveau ${i + 1} déjà gagné`);
            const sol = S.solve(s, 600000); assert.ok(typeof sol === 'string' && sol.length > 0, `niveau ${i + 1} sans solution`);
            const u = S.level(i); for (const d of sol) assert.ok(S.move(u, d).moved, `niveau ${i + 1} : pas ${d} refusé`);
            assert.ok(S.won(u), `niveau ${i + 1} : la solution gagne`);
        });
    });
    await t('les niveaux 21 et plus : lus, archiviste dedans, autant de cartons que d’emplacements, la solution gardée gagne, taille raisonnable', () => {
        for (let i = 20; i < S.count; i++) {
            const s = S.level(i), lv = S.LEVELS[i]; assert.equal(s.boxes.length, S.goals(s).length, `niveau ${i + 1}`); assert.ok(s.boxes.length >= 2, `niveau ${i + 1} : au moins 2 cartons`);
            assert.ok(s.p >= 0 && s.map[s.p] !== '#' && s.map[s.p] !== '~', `niveau ${i + 1} : l’archiviste dans la salle`); assert.equal(S.won(s), false, `niveau ${i + 1} déjà gagné`);
            assert.ok(lv.length <= 12 && Math.max(...lv.map(l => l.length)) <= 14, `niveau ${i + 1} trop grand`); assert.ok(/^[# .$*@+]+$/.test(lv.join('')), `niveau ${i + 1} : caractères`);
            const sol = S.unpack(S.SOLS[i]); assert.ok(/^[udlr]{4,}$/.test(sol), `niveau ${i + 1} : solution gardée`);
            for (const d of sol) assert.ok(S.move(s, d).moved, `niveau ${i + 1} : pas ${d} refusé`);
            assert.ok(S.won(s), `niveau ${i + 1} : la solution gagne`); assert.ok(S.plan(i) && S.plan(i).length >= 6, `niveau ${i + 1} : pas trivial`);
        }
        for (let i = 0; i < 20; i++) assert.ok(S.plan(i), `niveau ${i + 1} : solution gardée`);
    });
    await t('pas de doublon (rotations et miroirs compris), paliers de plus en plus durs (cartons, poussées)', () => {
        const rot = m => m[0].map((_, c) => m.map(r => r[c]).reverse()), mir = m => m.map(r => r.slice().reverse());
        const canon = lines => { const w = Math.max(...lines.map(l => l.length)); let m = lines.map(l => [...(l + ' '.repeat(w)).slice(0, w).replace('@', ' ').replace('+', '.')]); const f = []; for (let k = 0; k < 4; k++) { f.push(m.map(r => r.join('')).join('|'), mir(m).map(r => r.join('')).join('|')); m = rot(m); } return f.sort()[0]; };
        const seen = new Map(); S.LEVELS.forEach((lv, i) => { const k = canon(lv); assert.ok(!seen.has(k), `niveau ${i + 1} = niveau ${seen.get(k) + 1}`); seen.set(k, i); });
        assert.ok(S.TIERS.length >= 5 && S.TIERS[0].from === 0, 'des paliers'); S.TIERS.forEach((t, k) => { if (k) assert.ok(t.from > S.TIERS[k - 1].from && t.from < S.count); });
        assert.equal(S.tierOf(0), 0); assert.equal(S.tierOf(S.count - 1), S.TIERS.length - 1);
        // (par place à l'écran : idAt)
        const pushes = x => S.plan(S.idAt(x)).length, boxes = x => S.level(S.idAt(x)).boxes.length;
        const avg = (k, f) => { const a = S.TIERS[k].from, b = S.TIERS[k + 1]?.from ?? S.count; let n = 0; for (let i = a; i < b; i++) n += f(i); return n / (b - a); };
        for (let k = 1; k < S.TIERS.length; k++) {
            assert.ok(avg(k, pushes) > avg(k - 1, pushes), `palier ${k + 1} : poussées ${avg(k, pushes)} ≤ ${avg(k - 1, pushes)}`);
            if (k >= 2) assert.ok(avg(k, boxes) >= avg(k - 1, boxes), `palier ${k + 1} : cartons`); // (les 20 faits main ont souvent 3 ou 4 cartons, les 21–60 en ont 2 ou 3)
        }
        const tk = name => S.TIERS.findIndex(t => t.name === name);
        for (let x = 20; x < S.TIERS[tk('Moyen')].from; x++) assert.ok(boxes(x) >= 2 && boxes(x) <= 3, `niveau ${x + 1} : 2 ou 3 cartons`);
        for (let x = S.TIERS[tk('Difficile')].from; x < S.TIERS[tk('Maître')].from; x++) assert.ok(boxes(x) >= 4 && boxes(x) <= 7, `niveau ${x + 1} : 4 à 7 cartons`);
        for (let x = S.TIERS[tk('Maître')].from; x < S.count; x++) assert.ok(boxes(x) >= 6 && boxes(x) <= 8, `niveau ${x + 1} : 6 à 8 cartons`);
        const size = k => (S.TIERS[k + 1]?.from ?? S.count) - S.TIERS[k].from;
        for (let k = tk('Facile'); k <= tk('Expert'); k++) assert.ok(size(k) >= 80, `palier ${S.TIERS[k].name} : 80 niveaux`);
        assert.equal(size(tk('Maître')), 30); assert.equal(size(tk('Grand maître')), 30); assert.equal(tk('Grand maître'), S.TIERS.length - 1, 'Grand maître en dernier');
        // Maître et Grand maître : plus durs qu'Expert (poussées en moyenne et cartons)
        assert.ok(avg(tk('Maître'), pushes) > avg(tk('Expert'), pushes) && avg(tk('Grand maître'), pushes) > avg(tk('Maître'), pushes));
        assert.ok(avg(tk('Maître'), boxes) > avg(tk('Expert'), boxes));
        // tout est dans la partie 1 (les classiques) ; une partie 2 viendra après
        assert.deepEqual(S.PARTS.map(p => p.part), [1]); for (let id = 0; id < S.count; id++) assert.equal(S.partOf(id), 1);
        // à l'intérieur d'un palier, ça monte aussi (en gros) : la seconde moitié demande plus d'effort que la première
        // (effort = poussées + 1,5 × changements de carton + 2 × cartons, d'après la solution gardée)
        const effort = x => { const pl = S.plan(S.idAt(x)); let ch = 0; pl.forEach((q, j) => { if (!j || q.from !== pl[j - 1].to) ch++; }); return pl.length + 1.5 * ch + 2 * boxes(x); };
        for (let k = 1; k < S.TIERS.length; k++) { const a = S.TIERS[k].from, b = S.TIERS[k + 1]?.from ?? S.count, m = Math.floor((a + b) / 2); let p1 = 0, p2 = 0; for (let x = a; x < m; x++) p1 += effort(x); for (let x = m; x < b; x++) p2 += effort(x); assert.ok(p2 / (b - m) >= p1 / (m - a), `palier ${S.TIERS[k].name} : ça monte`); }
        assert.ok(avg(S.TIERS.length - 1, pushes) >= 35, 'les derniers sont longs');
    });
    await t('identifiants stables : les records « n0…n259 » et les parties « lv » d’avant visent le même niveau, dans le même palier ; l’ordre à l’écran', () => {
        // les 260 niveaux d'avant (id 0 à 259), à l'identique
        const sum = require('node:crypto').createHash('sha1').update(S.LEVELS.slice(0, 260).map(l => l.join('|')).join('\n')).digest('hex');
        assert.equal(sum, '9b26ad6ee24d192571a9b9ad8432a84d73093c11', 'les id 0…259 n’ont pas bougé');
        assert.equal(S.LEVELS[59].join('|'), '########|#    #.#|#      #|#    . #|#$$ $ ##|#+ # ##|######');
        // l'ordre : chaque id une fois ; posOf et idAt l'un l'autre ; les 20 faits main restent 1 à 20
        assert.equal(S.ORDER.length, S.count); assert.equal(new Set(S.ORDER).size, S.count);
        for (let id = 0; id < S.count; id++) assert.equal(S.idAt(S.posOf(id)), id);
        for (let id = 0; id < 20; id++) assert.equal(S.posOf(id), id);
        // le palier d'avant (1–20 Débutant, 21–60 Facile, 61–100 Moyen, 101–140 Corsé, 141–180 Difficile, 181–220 Très difficile, 221–260 Expert)
        const OLD = [[0, 'Débutant'], [20, 'Facile'], [60, 'Moyen'], [100, 'Corsé'], [140, 'Difficile'], [180, 'Très difficile'], [220, 'Expert']];
        for (let id = 0; id < 260; id++) { const was = OLD.filter(([f]) => id >= f).pop()[1]; assert.equal(S.TIERS[S.tierOf(S.posOf(id))].name, was, `id ${id}`); }
        // une valeur gardée (record « n{id} », partie « lv », réglage « level ») → le même id ; une valeur abîmée → 0
        for (const v of [0, 7, 59, 220, 259, '42']) assert.equal(S.cleanId(v), Number(v));
        for (const v of [-1, S.count, 'x', null, undefined, NaN]) assert.equal(S.cleanId(v), 0);
        // un ordre faux est refusé (il manquerait un niveau)
        assert.equal(S.setOrder(S.ORDER.slice(1)), false); assert.equal(S.setOrder([...S.ORDER.slice(0, -1), 0]), false);
        // plus tard : un caractère inconnu se lit comme du sol et reste noté (s.special)
        const fut = S.parse(['#####', '#@$.#', '#^  #', '#####']); assert.equal(fut.special[11], '^'); assert.equal(S.parse(S.LEVELS[0]).special, undefined);
    });
    await t('💡 sur tous les niveaux : depuis le départ et en route sur la solution, vite ; hors du chemin, le solveur borné ; perdu = « plus de solution »', () => {
        for (let i = 0; i < S.count; i++) {
            const s = S.level(i), t0 = Date.now(), sol = S.unpack(S.SOLS[i]), r = S.hintAt(s, i);
            assert.ok(/^[udlr]$/.test(r.d || ''), `niveau ${i + 1} : 💡 au départ`);
            // suivre les conseils jusqu'au bout gagne
            let n = 0; while (!S.won(s) && n++ < sol.length * 3) { const h = S.hintAt(s, i); assert.ok(/^[udlr]$/.test(h.d || ''), `niveau ${i + 1} : 💡 au pas ${n}`); assert.ok(S.move(s, h.d).moved); }
            assert.ok(S.won(s), `niveau ${i + 1} : les conseils mènent au bout`); assert.deepEqual(S.hintAt(s, i), {d: ''});
            assert.ok(Date.now() - t0 < 1500, `niveau ${i + 1} : ${Date.now() - t0} ms`);
        }
        // l'archiviste fait un détour (sans pousser) : la solution gardée sert encore
        const i = S.count - 1, s = S.level(i), d0 = ['u', 'd', 'l', 'r'].find(d => { const c = S.parse(S.LEVELS[i]); const m = S.move(c, d); return m.moved && !m.pushed; });
        if (d0) { S.move(s, d0); const h = S.hintAt(s, i); assert.ok(/^[udlr]$/.test(h.d || ''), 'après un détour'); }
        // hors du chemin, sur un dur : réponse bornée en temps (trouvée, impossible ou « je ne trouve pas »)
        const off = S.level(S.count - 1), t1 = Date.now(); for (const d of 'udlrudlr') { const c = JSON.parse(JSON.stringify(off)); if (S.move(c, d).pushed) { Object.assign(off, c); break; } }
        const h2 = S.hintAt(off, S.count - 1, {max: 150000, ms: 700}); assert.ok(h2.d !== undefined || h2.none || h2.unknown); assert.ok(Date.now() - t1 < 1500, `borné : ${Date.now() - t1} ms`);
        // un carton coincé : plus de solution, c'est sûr
        assert.deepEqual(S.hintAt(S.parse(['#####', '#$ .#', '#@  #', '#####'])), {none: true});
        // sans solution gardée ni temps : la recherche dit qu'elle s'est arrêtée
        assert.equal(S.search(S.level(S.count - 1), 50).full, false);
    });
    await t('pousser : un carton à la fois, jamais dans un mur ; les coins sont des cases perdues ; l’indice suit une solution', () => {
        const s = S.parse(['#######', '#@$$ .#', '#    .#', '#######']);
        assert.equal(S.move(s, 'r').moved, false, 'deux cartons d’un coup');
        assert.equal(S.move(s, 'u').moved, false, 'un mur');
        const r = S.move(s, 'd'); assert.ok(r.moved && !r.pushed); assert.equal(s.moves, 1);
        const one = S.level(0); assert.equal(S.hint(one), 'r'); S.move(one, 'r'); S.move(one, 'r'); const w = S.move(one, 'r'); assert.ok(w.pushed && w.won); assert.equal(one.pushes, 2);
        const dead = S.deadCells(S.parse(['#####', '#@  #', '# $.#', '#####'])); assert.ok(dead.has(6), 'le coin haut-gauche'); assert.equal(dead.has(13), false, 'l’emplacement');
        const stuck = S.parse(['#####', '#$ .#', '#@  #', '#####']); assert.equal(S.solve(stuck), null, 'un carton dans un coin : plus de solution');
        assert.equal(S.walk(S.level(1), S.level(1).p), '');
    });

    console.log('🟫 Pentominos (moteur)');
    await t('les 12 pièces de 5 carrés : 63 positions différentes ; ⟳ et ⇋ tournent et retournent vraiment', () => {
        assert.equal(P.PIECES.length, 12); P.PIECES.forEach(k => assert.equal(P.orient(k, 0).length, 5));
        assert.deepEqual(P.PIECES.map(k => P.uniqueOrients(k).length), [8, 2, 8, 8, 8, 4, 4, 4, 4, 1, 8, 4]);
        const key = a => { const r0 = Math.min(...a.map(x => x[0])), c0 = Math.min(...a.map(x => x[1])); return JSON.stringify(a.map(([r, c]) => [r - r0, c - c0]).sort((x, y) => x[0] - y[0] || x[1] - y[1])); };
        for (const k of P.PIECES) for (let o = 0; o < 8; o++) {
            assert.equal(JSON.stringify(P.orient(k, P.rotate(o))), key(P.orient(k, o).map(([r, c]) => [c, -r])), `${k} ${o} ⟳`);
            assert.equal(JSON.stringify(P.orient(k, P.flip(o))), key(P.orient(k, o).map(([r, c]) => [r, -c])), `${k} ${o} ⇋`);
        }
    });
    await t('le solveur remplit 6 × 10, 5 × 12, 4 × 15 et 3 × 20 (chaque case une seule fois) ; une pièce mal posée → impossible', () => {
        for (const sz of Object.keys(P.SIZES)) {
            const b = P.create(sz), t0 = Date.now(), sol = P.solve(b); assert.ok(sol, sz); assert.equal(sol.length, 12);
            assert.ok(Date.now() - t0 < 4000, `${sz} : ${Date.now() - t0} ms`);
            const seen = new Set(); sol.forEach(p => { assert.ok(P.fits({...b, placed: sol}, p)); P.covered(p).forEach(([r, c]) => { const k = `${r},${c}`; assert.ok(!seen.has(k)); assert.ok(r >= 0 && c >= 0 && r < b.h && c < b.w); seen.add(k); }); });
            assert.equal(seen.size, b.h * b.w);
            assert.ok(P.done({...b, placed: sol}));
        }
        const b = P.create('6x10'); b.placed.push({k: 'X', o: 0, r: 0, c: 0}); assert.equal(P.solve(b), null, 'le X dans le coin laisse un trou d’une case');
        assert.equal(P.fits(b, {k: 'I', o: 0, r: 0, c: 6}), false, 'déborde'); assert.equal(P.fits(b, {k: 'I', o: 0, r: 0, c: 1}), false, 'chevauche le X');
        const part = P.create('6x10'), full = P.solve(part); part.placed = full.slice(0, 5); const rest = P.solve(part); assert.ok(rest); assert.deepEqual(rest.slice(0, 5), full.slice(0, 5), 'les pièces posées restent');
    });

    console.log('🔵 Symboles à repérer (moteur)');
    await t('ordre 3, 5, 7 : 13, 31, 57 cartes de 4, 6, 8 symboles ; deux cartes ont toujours exactement un symbole commun', () => {
        for (const n of [3, 5, 7]) {
            const cards = Y.deck(n, L.rng('s' + n)); assert.equal(cards.length, n * n + n + 1); assert.equal(Y.sizes[n], cards.length);
            cards.forEach(c => { assert.equal(c.length, n + 1); assert.equal(new Set(c).size, n + 1); });
            for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) assert.equal(Y.common(cards[i], cards[j]).length, 1, `${n} : cartes ${i} et ${j}`);
            assert.equal(new Set(cards.flat()).size, n * n + n + 1);
        }
        assert.ok(Y.EMOJIS.length >= 57 && new Set(Y.EMOJIS).size === Y.EMOJIS.length, 'assez de dessins, tous différents');
    });

    console.log('🔢 Le compte est bon (moteur)');
    await t('opérations : pas de négatif, pas de zéro, divisions justes ; points 10 / 7 / 5 / 0 ; tirage de 6 plaques', () => {
        assert.equal(C.op(7, '-', 9), null); assert.equal(C.op(9, '-', 9), null); assert.equal(C.op(10, '÷', 3), null); assert.equal(C.op(12, '÷', 3), 4); assert.equal(C.op(25, '×', 4), 100);
        assert.deepEqual([0, 3, 5, 9, 10, 11].map(C.points), [10, 7, 7, 5, 5, 0]);
        for (let k = 0; k < 30; k++) { const d = C.draw(L.rng('d' + k)); assert.equal(d.nums.length, 6); assert.ok(d.target >= 101 && d.target <= 999); const cnt = {}; d.nums.forEach(v => { cnt[v] = (cnt[v] || 0) + 1; assert.ok(C.PLAQUES.includes(v)); assert.ok(cnt[v] <= (v <= 10 ? 2 : 1)); }); }
        assert.equal(C.draw(L.rng('y'), 1887).target, 1887);
    });
    await t('le solveur : le compte exact (vérifié pas à pas), sinon le plus proche ; rapide', () => {
        const check = (nums, target) => {
            const t0 = Date.now(), s = C.solve(nums, target); assert.ok(Date.now() - t0 < 2500, `${Date.now() - t0} ms`);
            const pool = nums.slice();
            for (const [a, o, b, r] of s.steps) { let i = pool.indexOf(a); assert.ok(i >= 0); pool.splice(i, 1); i = pool.indexOf(b); assert.ok(i >= 0); pool.splice(i, 1); assert.equal(C.op(a, o, b), r); pool.push(r); }
            assert.ok(pool.includes(s.best)); assert.equal(s.diff, Math.abs(s.best - target));
            return s;
        };
        const y = check([1, 3, 7, 10, 25, 100], 1887); assert.equal(y.diff, 0, 'l’année 1887');
        assert.equal(check([2, 3, 5, 7, 25, 50], 100).steps.length, 1, 'le plus court : 50 × 2');
        assert.equal(check([3, 5, 7, 9, 25, 50], 100).steps.length, 2, 'le plus court : 50 × (5 − 3), ou 25 × (9 − 5)…');
        const far = check([1, 1, 2, 2, 3, 3], 997); assert.ok(far.diff > 0);
        for (let k = 0; k < 15; k++) { const d = C.draw(L.rng('c' + k)); check(d.nums, d.target); }
        const easy = C.solve([100, 75, 50, 25, 10, 9], 999, {use: 2}); assert.ok(easy.steps.length <= 1, 'l’ordinateur facile n’utilise que quelques plaques');
    });

    console.log('✏️ Mots en grille (moteur)');
    await t('les mots en capitales sans accents ; la grille : chaque mot se lit, chaque suite de lettres est un mot, tout se croise', () => {
        assert.equal(G.up('Élise-Marie d’Œuvre'), 'ELISEMARIEDOEUVRE');
        assert.ok(G.GENERIC.length >= 40 && G.GENERIC.every(([w]) => G.up(w) === w && w.length >= 3));
        for (let k = 0; k < 6; k++) {
            const entries = L.shuffle(G.GENERIC, L.rng('g' + k)).slice(0, 16).map(([w, clue]) => ({w, clue})), g = G.crossword(entries, 15);
            assert.ok(g.placed.length >= 8, `${g.placed.length} mots posés`); assert.ok(g.rows <= 15 && g.cols <= 15);
            g.placed.forEach(p => assert.equal(G.wordCells(p).map(x => g.cells[x]).join(''), p.w));
            const runs = [];
            for (const dir of ['h', 'v']) for (let a = 0; a < (dir === 'h' ? g.rows : g.cols); a++) { let cur = ''; for (let b = 0; b <= (dir === 'h' ? g.cols : g.rows); b++) { const ch = g.cells[dir === 'h' ? `${a},${b}` : `${b},${a}`]; if (ch) cur += ch; else { if (cur.length > 1) runs.push(cur); cur = ''; } } }
            assert.equal(runs.length, g.placed.length, 'pas de mot parasite'); runs.forEach(w => assert.ok(g.placed.some(p => p.w === w), w));
            g.placed.slice(1).forEach(p => assert.ok(G.wordCells(p).some(x => g.placed.some(q => q !== p && G.wordCells(q).includes(x))), `${p.w} croise`));
            const typed = {...g.cells}; assert.ok(G.done(g, typed)); const k0 = Object.keys(typed)[0]; typed[k0] = typed[k0] === 'A' ? 'B' : 'A'; assert.deepEqual(G.wrong(g, typed), [k0]); assert.equal(G.done(g, typed), false);
        }
    });

    console.log('📦 Pousse-cartons : partie 1 · classique / partie 2 · salles spéciales (sans navigateur)');
    await t('réglages (cfg.part, cfg.level2), départ, partie gardée sans « part » = partie 1, changement de partie sur un sous-AbortController, records n… et p2:… inchangés', async () => {
        const defs = new Map(), W = globalThis;
        const hadWin = 'window' in global, oldWin = global.window;
        global.window = W;
        W.LCNDA_JEUX_FAMILLE = {register: d => defs.set(d.key, d)}; W.LCNDA_JEUX_PLATEAU = {shell: () => { throw Object.assign(new Error('partie 1'), {part1: true}); }}; W.LCNDA_DEFIS = D;
        try {
            W.LCNDA_CARTONS2 = require('../assets/js/app-jeu-cartons2-moteur.js'); require('../assets/js/app-jeu-cartons2-niveaux.js'); require('../assets/js/app-jeu-cartons2.js');
            const U = W.LCNDA_CARTONS2_UI; assert.ok(U && U.first() === 'p2-c01-01');
            delete require.cache[require.resolve('../assets/js/app-jeu-defis.js')]; require('../assets/js/app-jeu-defis.js');
            const def = defs.get('cartons'); assert.ok(def, 'cartons enregistré');
            assert.match(def.desc, /560 niveaux \+ 6 348 salles spéciales/); assert.equal(W.LCNDA_CARTONS2.LEVELS.length, 6348, 'la description suit le nombre de niveaux de la partie 2');
            // réglages : partie 1 par défaut ; partie 2 et son niveau lisible ; valeurs fausses → partie 1, premier niveau
            const base = def.clean(def.defaults()); assert.equal(base.part, 1); assert.equal(base.level2, 'p2-c01-01'); assert.equal(base.level, 0);
            assert.equal(def.clean({}).part, 1, 'une préparation d’avant (sans part) : partie 1');
            const c2 = def.clean({...def.defaults(), part: '2', level2: 'p2-c03-07'}); assert.equal(c2.part, 2); assert.equal(c2.level2, 'p2-c03-07');
            assert.equal(def.clean({part: 3}).part, 1); assert.equal(def.clean({part: 2, level2: 'p2-c99-99'}).level2, 'p2-c01-01');
            // départ : la partie 1 est toujours prête ; la partie 2 en plus quand on la choisit
            const g1 = await def.start(def.clean({level: 5})); assert.equal(g1.part, 1); assert.equal(g1.p2, undefined); assert.equal(g1.lv, 5);
            const g2 = await def.start(c2); assert.equal(g2.part, 2); assert.equal(g2.p2.lv, 'p2-c03-07'); assert.ok(g2.s && g2.lv === 0, 'la partie 1 prête aussi');
            assert.deepEqual(JSON.parse(JSON.stringify(g2)).p2.lv, 'p2-c03-07', 'la partie 2 se garde en JSON');
            // ensembles prêts : les deux d'avant restent en partie 1, « Les salles spéciales » ouvre la partie 2
            assert.equal(def.ready.find(r => r.k === 'debut').cfg.part, 1); assert.equal(def.ready.find(r => r.k === 'ruse').cfg.part, 1);
            const rs = def.ready.find(r => r.k === 'salles'); assert.equal(rs.cfg.part, 2); assert.equal(def.clean({...base, ...rs.cfg}).level2, 'p2-c01-01');
            // le corps : une partie gardée sans « part » → partie 1 (le corps d'avant, ici arrêté au Pl.shell factice)
            const mk = () => { const ac = new AbortController(); let fin = null; return {ac, api: {signal: ac.signal, onCleanup: f => { fin = f; }, save: () => {}, sidebar: () => {}, sub: () => {}, esc: x => x, plural: (n, w) => `${n} ${w}`}, stop: () => { ac.abort(); fin?.(); }}; };
            const old = {lv: 3, s: D.soko.level(3), hist: [], cfg: def.clean({level: 3})}; delete old.cfg.part;
            let m = mk(); assert.throws(() => def.mount({}, old, m.api), e => e.part1); assert.equal(old.part, 1); assert.equal(old.p2, undefined);
            // partie 2 : le corps de la partie 2, avec son propre signal ; « Partie 1 » le remplace sans recharger
            const calls = []; const realMount = U.mount;
            U.mount = (host, g, a, opts) => { calls.push({a, opts}); a.onCleanup(() => calls.push('cleanup2')); };
            try {
                const g = {...await def.start(c2), cfg: {...c2}}; m = mk(); def.mount({}, g, m.api);
                assert.equal(calls.length, 1); const a2 = calls[0].a; assert.notEqual(a2.signal, m.api.signal); assert.equal(a2.signal.aborted, false);
                assert.equal(typeof calls[0].opts.onPart1, 'function');
                assert.throws(() => calls[0].opts.onPart1(), e => e.part1, 'le corps de la partie 1 monte');
                assert.equal(a2.signal.aborted, true, 'le sous-signal de la partie 2 est arrêté'); assert.ok(calls.includes('cleanup2'), 'la partie 2 s’est rangée (chrono, sauvegarde)');
                assert.equal(g.part, 1); assert.equal(g.cfg.part, 1, '« Rejouer » reste en partie 1'); assert.equal(m.api.signal.aborted, false, 'la page reste ouverte');
                assert.equal(g.p2.lv, 'p2-c03-07', 'la partie 2 reste gardée');
                // et la sortie de la page arrête le sous-signal en cours
                const g3 = {...await def.start(c2), cfg: {...c2}}; const m3 = mk(); def.mount({}, g3, m3.api); const a3 = calls[calls.length - 1].a; m3.stop(); assert.equal(a3.signal.aborted, true); assert.ok(calls.filter(x => x === 'cleanup2').length >= 2);
            } finally { U.mount = realMount; }
            // les clés de record ne bougent pas
            assert.equal(U.recordKey('p2-c03-07'), 'p2:p2-c03-07');
            assert.ok(fs.readFileSync(path.join(__dirname, '../assets/js/app-jeu-defis.js'), 'utf8').includes("Pl.records.add('cartons', `n${g.lv}`"), 'records de la partie 1 : n{id}');
        } finally { ['LCNDA_JEUX_FAMILLE', 'LCNDA_JEUX_PLATEAU', 'LCNDA_DEFIS'].forEach(k => delete W[k]); if (hadWin) global.window = oldWin; else delete global.window; }
    });

    if (process.env.NO_BROWSER) console.log('Navigateur\n  (NO_BROWSER : partie navigateur sautée)'); else await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-defis-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$tag = function ($t) use ($p) { $s = $p->prepare('SELECT id FROM event_types WHERE gedcom_tag=? LIMIT 1'); $s->execute([$t]); $id = (int) $s->fetchColumn();
    if (!$id) { $p->prepare('INSERT INTO event_types(name, gedcom_tag) VALUES(?, ?)')->execute([$t, $t]); $id = (int) $p->lastInsertId(); } return $id; };
$place = function ($n) use ($p) { $s = $p->prepare('SELECT id FROM places WHERE name=?'); $s->execute([$n]); $id = (int) $s->fetchColumn(); if (!$id) { $p->prepare('INSERT INTO places(name) VALUES(?)')->execute([$n]); $id = (int) $p->lastInsertId(); } return $id; };
$first = ['Jean', 'Marie', 'Pierre', 'Louise', 'Antoine', 'Jeanne', 'Étienne', 'Marguerite', 'François', 'Catherine', 'Joseph', 'Anne', 'Bertrand', 'Germaine', 'Honoré', 'Rosalie'];
$last = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
$towns = ['Auch', 'Condom', 'Lectoure', 'Mirande', 'Nogaro', 'Eauze', 'Fleurance', 'Mauvezin'];
$jobs = ['laboureur', 'tisserand', 'meunier', 'forgeron', 'tailleur', 'boulanger', 'menuisier', 'couturière'];
$ids = [];
for ($i = 0; $i < 32; $i++) {
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,occupation,living_status,is_private) VALUES(?,?,?,?,?,0)")->execute([$first[$i % 16], $last[$i % 4], $i % 2 ? 'female' : 'male', $jobs[$i % 8], 'deceased']);
    $id = (int) $p->lastInsertId(); $ids[] = $id;
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('BIRT'), (3 + $i % 20) . ' mai ' . (1700 + $i * 7), 1700 + $i * 7, $place($towns[$i % 8])]);
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('DEAT'), (string) (1760 + $i * 7), 1760 + $i * 7, $place($towns[($i + 3) % 8])]);
}
$p->exec("INSERT INTO persons(first_name,last_name,gender,occupation,living_status) VALUES('Vivant','Toujours','male','astronaute','living')");
$vivant = (int) $p->lastInsertId();
$p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $vivant, $tag('BIRT'), '1990', 1990, $place('Vivantville')]);
$p->exec("INSERT INTO persons(first_name,last_name,gender,occupation,living_status,is_private) VALUES('Cachée','Secrète','female','espionne','deceased',1)");
$cachee = (int) $p->lastInsertId();
$p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $cachee, $tag('BIRT'), '1555', 1555, $place('Secretville')]);
for ($i = 0; $i < 6; $i++) { $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids[2 * $i], $ids[2 * $i + 1]]); $f = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['family', $f, $tag('MARR'), (string) (1730 + $i * 9), 1730 + $i * 9, $place('Auch')]);
    $p->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $ids[12 + $i]]); }
// le vivant marié à une ancêtre (son nom ne doit jamais sortir), et la fiche cachée mère d'un ancêtre
$p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$vivant, $ids[31]]); $f = (int) $p->lastInsertId();
$p->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['family', $f, $tag('MARR'), '2015', 2015, $place('Auch')]);
$p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids[30], $cachee]); $f = (int) $p->lastInsertId();
$p->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)')->execute([$f, $ids[29]]);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['cartons', 'pentos', 'symboles', 'comptebon', 'grillemots'];
    const SECRET = /Vivant|Toujours|TOUJOURS|astronaute|ASTRONAUTE|Cachée|Secrète|SECRETE|espionne|ESPIONNE|1990|1555|2015/;
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage();
        const errors = [], posts = []; let watch = false;
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return; // la copie des réglages de l'interface, jamais les parties
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
        await page.goto(base);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)) && window.LCNDA_DEFIS, KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const setup = async key => {
            await J(() => localStorage.removeItem('lcnda-jeux-famille-v1')); // pas plus de 30 parties gardées : on repart de zéro
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
        };
        const seg = (k, v) => page.click(`#jf-setup-form [data-jf-seg="${k}"][data-v="${v}"]`);
        const players = async n => { while (await page.$$eval('.jf-player', l => l.length) > n) await page.click('.jf-player:last-child [data-jf-pdel]'); while (await page.$$eval('.jf-player', l => l.length) < n) await page.click('[data-jf-padd]'); };
        const startGame = async key => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(); assert.equal(g.kind, key); return g; };
        const rules = async re => { await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), re); await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };

        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'echecs', 'j2048', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('📦 pousse-cartons : flèches, niveau réussi et record, ↶, niveau suivant, 💡 puis la solution jusqu’au bout, clic pour marcher, reprise', async () => {
            await setup('cartons'); await startGame('cartons'); watch = true;
            assert.equal(await page.$$eval('.jso-board .is-box', l => l.length), 1);
            await page.focus('.jso-board'); await page.keyboard.press('ArrowLeft'); assert.equal((await game()).s.moves, 0, 'un mur');
            for (let k = 0; k < 3; k++) await page.keyboard.press('ArrowRight');
            let g = await game(); assert.equal(g.finished, true); assert.equal(g.s.moves, 3); assert.match(await page.textContent('.goose-status'), /Tous les cartons sont rangés/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').cartons?.n0); assert.equal(rec.w, 1); assert.equal(rec.best.v, 3);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.finished, false); assert.equal(g.s.moves, 2);
            await page.keyboard.press('ArrowRight'); await page.click('[data-jso-next]'); g = await game(); assert.equal(g.lv, 1); assert.equal(g.s.moves, 0);
            assert.ok(await page.$('[data-jso-lv="0"].is-done'), 'le niveau 1 coché');
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jdf-pad .is-hint'); assert.equal((await game()).hintsLeft, 2);
            await rules(/Pousse chaque carton/);
            // le reste de la solution du solveur, au clavier
            const sol = await J(() => window.LCNDA_DEFIS.soko.solve(window.LCNDA_JEUX_FAMILLE._games()[0].s));
            const KEY = {u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight'};
            await page.focus('.jso-board'); for (const d of sol) await page.keyboard.press(KEY[d]);
            g = await game(); assert.equal(g.finished, true, 'niveau 2 réussi');
            if (shots) await page.screenshot({path: path.join(shots, 'cartons.png'), fullPage: true});
            // clic sur une case libre : l'archiviste y marche
            await page.click('[data-jso-lv="2"]'); g = await game(); const to = await J(() => { const s = window.LCNDA_JEUX_FAMILLE._games()[0].s, D = window.LCNDA_DEFIS.soko; for (let i = 0; i < s.map.length; i++) { if (s.map[i] === ' ' && !s.boxes.includes(i) && i !== s.p) { const w = D.walk(s, i); if (w && w.length >= 2) return i; } } return -1; });
            await page.click(`.jso-board [data-i="${to}"]`); g = await game(); assert.equal(g.s.p, to); assert.ok(g.s.moves >= 2);
            await page.click('[data-jso-restart]'); assert.equal((await game()).s.moves, 0);
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jso-board'); assert.equal((await game()).lv, 2, 'la partie reprend au niveau 3');
            watch = false;
        });
        await t('🟫 pentominos : 💡 pose une pièce, ↶, poser par la souris avec ⟳ et ⇋, refus, reprise d’une pièce, rectangle rempli', async () => {
            await setup('pentos'); await startGame('pentos'); watch = true;
            assert.equal(await page.$$eval('.jpento-board .jpento-c', l => l.length), 60); assert.equal(await page.$$eval('.jpento-tray .jpento-p', l => l.length), 12);
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.b.placed.length, 1); assert.equal(g.hintsLeft, 2);
            await page.click('[data-jp-undo]'); assert.equal((await game()).b.placed.length, 0);
            await page.click('.jpento-board [data-r="0"][data-c="0"]'); assert.match(await page.textContent('.jp-panel'), /Choisis d’abord une pièce/);
            await rules(/12 pièces/);
            const sol = await J(() => window.LCNDA_DEFIS.pento.solve(window.LCNDA_DEFIS.pento.create('6x10')));
            const place = async p => {
                if ((await game()).sel !== p.k) await page.click(`[data-jpe-p="${p.k}"]`);
                let o = (await game()).o?.[p.k] || 0;
                if ((o >= 4) !== (p.o >= 4)) { await page.click('[data-jpe-flip]'); o = (await game()).o[p.k]; }
                for (let k = 0; k < 4 && o !== p.o; k++) { await page.keyboard.press('r'); o = (await game()).o[p.k]; }
                assert.equal(o, p.o, `${p.k} orienté`);
                const cells = await J(a => window.LCNDA_DEFIS.pento.orient(a.k, a.o), p), h = Math.max(...cells.map(x => x[0])) + 1, w = Math.max(...cells.map(x => x[1])) + 1;
                await page.click(`.jpento-board [data-r="${p.r + Math.floor((h - 1) / 2)}"][data-c="${p.c + Math.floor((w - 1) / 2)}"]`);
            };
            await place(sol[0]); assert.equal((await game()).b.placed.length, 1);
            // une pièce qui ne rentre pas : refusée
            await page.click(`[data-jpe-p="${sol[1].k}"]`); const cov = await J(p => window.LCNDA_DEFIS.pento.covered(p), sol[0]);
            await page.click(`.jpento-board [data-r="${cov[0][0]}"][data-c="${cov[0][1]}"]`); g = await game();
            assert.equal(g.b.placed.length, 0, 'un clic sur une pièce posée la reprend'); assert.equal(g.sel, sol[0].k);
            await place(sol[0]);
            for (const p of sol.slice(1)) await place(p);
            g = await game(); assert.equal(g.b.placed.length, 12); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Le rectangle est rempli/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').pentos?.['6x10']); assert.equal(rec.w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'pentos.png'), fullPage: true});
            watch = false;
        });
        await t('🔵 symboles seul : prénoms de la famille (jamais un vivant), bon symbole, erreur bloquée, 💡, fin du temps et record', async () => {
            await setup('symboles'); await seg('faces', 'prenoms'); await seg('n', '3'); await startGame('symboles'); watch = true;
            let g = await game(); assert.ok(g.syms.some(x => x.p), 'des prénoms'); assert.ok(!SECRET.test(JSON.stringify(g.syms)), 'ni vivant ni fiche cachée');
            assert.equal(g.syms.length, 13); assert.equal(await page.$$eval('.jsy-zone [data-jsy-s]', l => l.length), 4);
            const common = (a, b) => a.find(x => b.includes(x));
            const wrong = g.hands[0].find(x => !g.center.includes(x));
            await page.click(`[data-jsy-pl="0"][data-jsy-s="${wrong}"]`); g = await game(); assert.ok(g.lock[0] > 0, 'bloqué'); assert.equal(g.scores[0], 0);
            await page.waitForTimeout(2100);
            g = await game(); await page.click(`[data-jsy-pl="0"][data-jsy-s="${common(g.hands[0], g.center)}"]`); g = await game(); assert.equal(g.scores[0], 1);
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jsy-s.is-hint'); g = await game();
            assert.equal(Number(await page.getAttribute('.jsy-s.is-hint', 'data-jsy-s')), common(g.hands[0], g.center));
            for (let k = 0; k < 14; k++) { g = await game(); await page.click(`[data-jsy-pl="0"][data-jsy-s="${common(g.hands[0], g.center)}"]`); }
            g = await game(); assert.equal(g.scores[0], 15, 'le paquet est rebattu quand il est fini');
            await rules(/exactement un symbole/);
            // la fin du temps (écrite pendant que la partie est fermée)
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await J(() => { const J = window.LCNDA_JEUX_FAMILLE, g = J._games()[0]; g.ms = g.cfg.time * 1000 - 600; J._write(g); });
            await page.click(`[data-jf-open="${g.id}"]`); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished, null, {timeout: 5000});
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').symboles?.['3-60']); assert.equal(rec.best.v, 15);
            assert.match(await page.textContent('[data-jf-eyebrow]'), /^PARTIE TERMINÉE/);
            if (shots) await page.screenshot({path: path.join(shots, 'symboles.png'), fullPage: true});
            watch = false;
        });
        await t('🔵 symboles à deux contre l’ordinateur, avec les portraits : l’ordinateur prend une carte, on en prend une', async () => {
            await setup('symboles'); await seg('faces', 'portraits'); await seg('n', '5'); await players(2); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'difficile');
            let g = await startGame('symboles'); watch = true;
            assert.equal(g.hands.length, 2); assert.equal(await page.$$eval('.jsy-zone', l => l.length), 2);
            assert.equal(await page.$$eval('.jsy-zone:nth-child(2) [data-jsy-s]', l => l.length), 0, 'on ne touche pas la carte de l’ordinateur');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].scores[1] >= 1, null, {timeout: 9000});
            g = await game(); await page.click(`[data-jsy-pl="0"][data-jsy-s="${g.hands[0].find(x => g.center.includes(x))}"]`); assert.equal((await game()).scores[0], 1);
            watch = false;
        });
        await t('🔢 le compte est bon : année de l’arbre avec son événement (jamais un vivant), calculs, ↶, le compte exact, solution, fin et record', async () => {
            await setup('comptebon'); await seg('target', 'annee'); await seg('rounds', '3'); await startGame('comptebon'); watch = true;
            let g = await game(); assert.equal(g.turns.length, 3); assert.ok(g.turns.every(x => x.ev && x.ev.y === x.target), 'une année par tirage'); assert.ok(!SECRET.test(JSON.stringify(g.turns)));
            assert.match(await page.textContent('.jcb-ev'), new RegExp(`en ${g.turns[0].target}`)); assert.match(await page.textContent('.jcb-ev'), /Naissance|Décès|Mariage/);
            assert.equal(await page.$$eval('.jcb-tok', l => l.length), 6);
            // un calcul, puis ↶
            const n = g.turns[0].nums; await page.click(`[data-jcb-tok="5"]`); await page.click('[data-jcb-op="+"]'); await page.click(`[data-jcb-tok="4"]`);
            assert.equal(await page.$$eval('.jcb-tok', l => l.length), 5); assert.match(await page.textContent('.jcb-steps'), new RegExp(`= ${n[5] + n[4]}`));
            await page.click('[data-jp-undo]'); assert.equal((await game()).turns[0].steps.length, 0);
            // la solution du solveur, à la souris
            const sol = await J(([a, b]) => window.LCNDA_DEFIS.compte.solve(a, b), [n, g.turns[0].target]);
            for (const [a, o, b] of sol.steps) {
                const ids = await page.$$eval('.jcb-tok', l => l.map(x => [Number(x.dataset.jcbTok), Number(x.textContent)]));
                const A = ids.find(x => x[1] === a), B = ids.find(x => x[1] === b && x !== A);
                await page.click(`[data-jcb-tok="${A[0]}"]`); await page.click(`[data-jcb-op="${o}"]`); await page.click(`[data-jcb-tok="${B[0]}"]`);
            }
            g = await game();
            if (sol.diff === 0) { assert.equal(g.turns[0].done, true); assert.equal(g.turns[0].pts, 10); assert.equal(g.scores[0], 10); assert.match(await page.textContent('.goose-status'), /Le compte est bon/); }
            else { await page.click('[data-jcb-stop]'); g = await game(); assert.equal(g.turns[0].diff, sol.diff); }
            assert.match(await page.textContent('.jcb-res'), /Une solution|Le plus proche/);
            await rules(/une nouvelle plaque/);
            await page.click('[data-jcb-next]'); await page.click('[data-jcb-stop]'); await page.click('[data-jcb-next]'); await page.click('[data-jcb-stop]');
            await page.click('[data-jcb-next]'); g = await game(); assert.equal(g.finished, true);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').comptebon?.['3-annee']); assert.equal(rec.best.v, g.scores[0]);
            if (shots) await page.screenshot({path: path.join(shots, 'comptebon.png'), fullPage: true});
            // contre l'ordinateur : il calcule son tour tout seul
            await setup('comptebon'); await seg('target', 'hasard'); await players(2); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'difficile');
            await startGame('comptebon'); await page.click('[data-jcb-stop]'); await page.click('[data-jcb-next]');
            g = await game(); assert.equal(g.turns[1].done, true, 'le tour de l’ordinateur est joué'); assert.ok(g.turns[1].steps.length > 0 || g.turns[1].diff >= 0);
            assert.equal(g.turns[1].diff, g.turns[1].sol.diff, 'l’ordinateur difficile trouve le meilleur');
            watch = false;
        });
        await t('✏️ mots en grille : mots de la famille (jamais un vivant), taper au clavier, ✓ vérifier, ↶, 💡, grille remplie et record ; mots de tous les jours', async () => {
            await setup('grillemots'); await startGame('grillemots'); watch = true;
            let g = await game(); assert.ok(g.gr.placed.length >= 6, `${g.gr.placed.length} mots`); assert.ok(g.gr.placed.some(p => /Le métier de|Le lieu de naissance de|Le prénom d/.test(p.k)), 'des définitions de la famille');
            assert.ok(!SECRET.test(JSON.stringify(g.gr)), 'ni vivant ni fiche cachée'); assert.ok(!(await page.textContent('.goose-page')).match(SECRET));
            const words = g.gr.placed;
            // un mot faux, vérifier, puis ↶
            await page.click(`[data-jgr-w="0"]`); const w0 = words[0], wrong = w0.w[0] === 'Z' ? 'Y' : 'Z';
            await page.keyboard.press(wrong); g = await game(); assert.equal(Object.values(g.typed)[0], wrong);
            await page.click('[data-jgr-check]'); assert.equal((await game()).bad.length, 1); await page.waitForSelector('.jgr-c.is-bad');
            await page.click('[data-jp-undo]'); assert.equal(Object.keys((await game()).typed).length, 0);
            await page.click('[data-jgr-hint]'); g = await game(); assert.equal(Object.keys(g.typed).length, 1); assert.equal(g.hintsLeft, 4);
            await rules(/mots croisés/);
            for (let i = 0; i < words.length; i++) {
                if ((await game()).finished) break;
                await page.click(`[data-jgr-w="${i}"]`); const s = (await game()).sel, cells = await J(p => window.LCNDA_DEFIS.grille.wordCells(p), words[i]);
                for (const k of cells.slice(cells.indexOf(`${s.r},${s.c}`))) await page.keyboard.press(words[i].w[cells.indexOf(k)]);
            }
            g = await game(); assert.equal(g.finished, true); assert.equal(g.gaveUp, false); assert.match(await page.textContent('.goose-status'), /La grille est remplie/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').grillemots?.['famille-12']); assert.equal(rec.w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'grille.png'), fullPage: true});
            await setup('grillemots'); await seg('words', 'generique'); g = await startGame('grillemots');
            assert.ok(g.gr.placed.every(p => p.gen), 'les mots de tous les jours'); await page.click('[data-jgr-give]'); g = await game(); assert.equal(g.finished, true); assert.equal(g.gaveUp, true);
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await J(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await setup('cartons'); await startGame('cartons'); await page.focus('.jso-board'); await page.keyboard.press('ArrowRight');
            await setup('comptebon'); await startGame('comptebon'); await page.click('[data-jcb-stop]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await J(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await J(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    await setup(k);
                    if (k === 'pentos' && theme) await seg('size', '3x20');
                    if (k === 'symboles' && theme) { await seg('n', '7'); await players(3); }
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${k} ${theme || 'clair'} préparation : ${o1}px de trop`);
                    await startGame(k); await page.waitForTimeout(250);
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${k} ${theme || 'clair'} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme || 'clair'}.png`), fullPage: true});
                }
            }
            await J(() => { delete document.documentElement.dataset.theme; });
            await page.setViewportSize({width: 1440, height: 950});
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));

        await t('en anglais : préparations et parties traduites', async () => {
            const RR = require('../scripts/i18n-remaining.js'), isFr = RR.make('en');
            const c2 = await browser.newContext({viewport: {width: 1300, height: 900}});
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
            await c2.addInitScript(() => { try { if (!sessionStorage.getItem('t-en')) { localStorage.setItem('lcnda-langue', 'en'); sessionStorage.setItem('t-en', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
            const p = await c2.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
            await p.goto(base); await p.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
            await p.evaluate(async () => { await window.LCNDA_APP.setModule('jeu'); }); await p.waitForSelector('select[name="variant"]');
            const opts = await p.$$eval('select[name="variant"] option', l => l.map(o => o.textContent));
            assert.ok(opts.includes('📦 Archive box pusher') && opts.includes('🔢 Numbers game'), opts.join(' | '));
            const texts = () => p.evaluate(() => {
                const el = document.querySelector('.goose-page'), out = new Set(), skip = 'script, style, textarea, svg text, .jf-player input, .side-button strong, .ui-avatar, [data-jf-sub], .jsy-card, .jcb-ev, .jgr-clue, .jgr-now';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                return [...out];
            });
            const bad = {};
            for (const k of KEYS) {
                if (!await p.$('select[name="variant"]')) { await p.click('[data-jf-new]'); await p.waitForSelector('select[name="variant"]'); }
                await p.selectOption('select[name="variant"]', k); await p.waitForSelector(`.jf-${k} #jf-setup-form`); await p.waitForTimeout(200);
                let left = (await texts()).filter(isFr); if (left.length > 3) bad[`préparation ${k}`] = left;
                await p.click('#jf-setup-form [type=submit]'); await p.waitForSelector('[data-jf-play] .jp-bar'); await p.waitForTimeout(300);
                left = (await texts()).filter(isFr); if (left.length > 3) bad[`partie ${k}`] = left;
                await p.click('[data-jp-rules]'); await p.waitForSelector('dialog[open] .jp-rules');
                const rl = (await p.$eval('dialog[open] .jp-rules', e => e.textContent)); if (/\b(les|des|une|pour|avec)\b/.test(rl)) bad[`règles ${k}`] = rl.slice(0, 200);
                await p.click('dialog[open] [data-h-close]');
            }
            assert.deepEqual(bad, {}); assert.deepEqual(errs, []);
            await c2.close();
        });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
