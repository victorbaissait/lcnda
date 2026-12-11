'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 6 jeux du groupe « mots » de la page Jeu : 🔎 Mot mystère, 🪢 Pendu, 🔀 Anagrammes, 🔢 Code secret des dates,
 * 🧩 Taquin d'une photo de famille, 📐 Tangram.
 *     node tests/test-jeux-mots.js          (SHOTS=dossier pour garder des captures, NOBROWSER=1 pour la partie Node seule)
 * 1. Le moteur sans écran (require) : les mots de l'arbre (jamais un vivant ni une fiche confidentielle), la grille du mot mystère
 *    (mots bien posés, sens selon le niveau, mot mystère dans les cases restantes), le pendu (lettres, masque, ordinateur), les
 *    anagrammes (mélange, indice, points), le code secret (bien / mal placés, dates valides, l'ordinateur trouve), le taquin
 *    (mélange soluble, glissement d'une ligne, solution optimale en 3 × 3, conseil), le tangram (7 pièces, chaque silhouette faite
 *    des 7 pièces sans chevauchement, vérification, aimantation) ; le dessin du pendu et le taquin des trésors (lot 25) repris.
 *    Chaque texte des fichiers a sa traduction dans les 7 langues.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque jeu, seul et contre l'ordinateur
 *    ou à deux, ↶, 💡, partie rouverte depuis la colonne de gauche, photos des vivants écartées du taquin, aucun POST, mode kiosque,
 *    en anglais, 390 px clair et sombre sans débordement, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

// le moteur s'appuie sur les aides des trésors du lot 25 (window.LCNDA_EXT.L25) : on les charge comme dans l'app
global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/heritage-tresors-lot25.js'); require('../assets/js/heritage-tresors-lot25c.js');
const M = require('../assets/js/app-jeu-mots-moteur.js');
const X25 = global.LCNDA_EXT.L25;

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

const FIRST = ['Jean', 'Marie', 'Pierre', 'Louise', 'Antoine', 'Jeanne', 'Étienne', 'Marguerite', 'François', 'Catherine', 'Joseph', 'Anne'];
const LAST = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
const TOWNS = ['Auch', 'Saint-Clar', 'Lectoure', 'Fleurance', 'Mauvezin', 'Condom', 'Eauze'];
const JOBS = ['cultivateur', 'meunière', 'forgeron', 'tisserand'];
const PEOPLE = Array.from({length: 40}, (_, i) => ({id: i + 1, first: FIRST[i % FIRST.length] + (i % 3 ? '' : '-Marie'), last: LAST[i % 4], name: `${FIRST[i % FIRST.length]} ${LAST[i % 4]}`,
    btown: TOWNS[i % 7], dtown: TOWNS[(i + 3) % 7], homes: [], job: JOBS[i % 4]}))
    .concat([{id: 98, first: 'Vivant', last: 'Toujours', name: 'Vivant Toujours', living: true, btown: 'Vivantville'}, {id: 99, first: 'Cachée', last: 'Secrète', name: 'Cachée Secrète', priv: true, btown: 'Secretville'}]);

(async () => {
    console.log('🔤 Les mots de l’arbre');
    await t('prénoms, noms, lieux, métiers : en capitales sans accents, sans doublon, jamais un vivant ni une fiche confidentielle', () => {
        const w = M.words(PEOPLE);
        assert.ok(w.length >= 20, String(w.length));
        assert.equal(new Set(w.map(o => o.l)).size, w.length, 'sans doublon');
        assert.ok(w.every(o => /^[A-Z]+$/.test(o.l) && o.l.length >= 3), 'des lettres A-Z seulement');
        assert.ok(w.some(o => o.l === 'ETIENNE' && o.kind === 'first'), 'Étienne → ETIENNE');
        assert.ok(w.some(o => o.l === 'SAINTCLAR' && o.up === 'SAINT-CLAR' && o.kind === 'places'), 'le trait d’union est gardé pour l’affichage');
        assert.ok(w.some(o => o.l === 'MEUNIERE' && o.kind === 'jobs'));
        assert.ok(!w.some(o => /VIVANT|TOUJOURS|CACHEE|SECRETE|SECRETVILLE/.test(o.l)), 'ni vivant ni confidentiel');
        assert.deepEqual([...new Set(M.words(PEOPLE, ['first']).map(o => o.kind))], ['first']);
        assert.ok(M.words(PEOPLE, ['first'], {min: 3, max: 5}).every(o => o.l.length <= 5));
    });

    console.log('🔎 Mot mystère (moteur)');
    await t('chaque mot est bien posé dans la grille, dans les sens permis par le niveau ; le mot mystère est dans les cases restantes', () => {
        const pool = M.words(PEOPLE), extra = M.words(PEOPLE, ['names', 'first', 'last', 'places']);
        let mysteries = 0;
        for (const n of [8, 10, 12, 14]) for (const lvl of ['facile', 'moyen', 'difficile']) {
            const b = M.wsBuild(pool.filter(o => o.l.length <= n), n, lvl, `t${n}${lvl}`, {extra});
            assert.equal(b.grid.length, n); assert.ok(b.grid.every(r => r.length === n && /^[A-Z]+$/.test(r)));
            assert.ok(b.placed.length >= 4, `${n} ${lvl} : ${b.placed.length} mots`);
            const dirs = M.DIRS[lvl].map(d => d.join());
            b.placed.forEach(p => {
                assert.equal(M.wsCells(p).map(([r, c]) => b.grid[r][c]).join(''), p.l, `${p.l} bien écrit`);
                assert.ok(dirs.includes([p.dr, p.dc].join()), `${p.l} : sens ${p.dr},${p.dc} permis en ${lvl}`);
            });
            if (b.mystery) {
                mysteries++;
                const used = new Set(b.placed.flatMap(p => M.wsCells(p).map(x => x.join())));
                const left = []; b.grid.forEach((row, r) => [...row].forEach((ch, c) => { if (!used.has(`${r},${c}`)) left.push(ch); }));
                assert.equal(left.join(''), b.mystery.l, 'les cases restantes, de gauche à droite et de haut en bas, donnent le mot mystère');
                assert.ok(!b.placed.some(p => p.l === b.mystery.l), 'le mot mystère n’est pas dans la liste');
            }
        }
        assert.ok(mysteries >= 9, `un mot mystère presque toujours (${mysteries} / 12 ; les grandes grilles demandent plus de mots que cette petite famille)`);
        // facile : seulement → et ↓
        assert.deepEqual(M.DIRS.facile, [[0, 1], [1, 0]]); assert.equal(M.DIRS.difficile.length, 8);
    });
    await t('sélection : une ligne droite de a à b, dans un sens ou dans l’autre ; une ligne tordue ne compte pas', () => {
        const b = M.wsBuild(M.words(PEOPLE), 10, 'difficile', 'sel');
        const p = b.placed[0], cells = M.wsCells(p), a = cells[0], z = cells[cells.length - 1];
        assert.equal(M.wsMatch(b.placed, a, z), 0); assert.equal(M.wsMatch(b.placed, z, a), 0, 'à l’envers aussi');
        assert.equal(M.wsLine([0, 0], [2, 1]), null, 'pas en ligne droite');
        assert.deepEqual(M.wsLine([3, 3], [1, 1]), [[3, 3], [2, 2], [1, 1]]);
        assert.equal(M.wsMatch(b.placed, [0, 0], [0, 0]) >= -1, true);
    });

    console.log('🪢 Pendu (moteur)');
    await t('les lettres proposées, le masque (espaces et traits d’union montrés), gagné, perdu', () => {
        const st = M.hangNew('Saint-Clar');
        assert.equal(M.hangMask(st), '_____-____');
        assert.equal(M.hangGuess(st, 'a'), 'ok'); assert.equal(M.hangGuess(st, 'A'), 'deja'); assert.equal(M.hangGuess(st, 'Z'), 'ko'); assert.equal(M.hangGuess(st, 'é'), 'ko', 'É compte pour E');
        assert.equal(M.hangMask(st), '_A___-__A_');
        ['S', 'I', 'N', 'T', 'C', 'L', 'R'].forEach(c => M.hangGuess(st, c)); assert.ok(M.hangWon(st)); assert.ok(!M.hangLost(st, 6));
        const lost = M.hangNew('DURAND'); 'QWXYZK'.split('').forEach(c => M.hangGuess(lost, c)); assert.ok(M.hangLost(lost, 6)); assert.ok(!M.hangLost(lost, 8));
        assert.deepEqual(M.HANG_MAX, {facile: 10, moyen: 8, difficile: 6});
    });
    await t('l’ordinateur devine d’après les mots de l’arbre : le niveau difficile trouve presque toujours', () => {
        const pool = M.words(PEOPLE, M.KINDS, {min: 4}); let won = 0;
        for (const o of pool) { const st = M.hangNew(o.up); let k = 0; while (!M.hangWon(st) && !M.hangLost(st, 8) && k++ < 30) M.hangGuess(st, M.hangAi(st, pool, 'difficile', L.rng(o.l))); if (M.hangWon(st)) won++; }
        assert.ok(won / pool.length > 0.9, `${won} / ${pool.length}`);
        const st = M.hangNew('LECTOURE'); M.hangGuess(st, 'E'); assert.ok(M.hangCandidates(st, pool).every(o => o.l.length === 8 && o.l[1] === 'E' && o.l[7] === 'E'));
    });
    await t('le dessin du pendu des trésors (lot 25) sert aussi ici : il suit le nombre d’erreurs permises', () => {
        const strokes = svg => (svg.match(/<path|<circle/g) || []).length;
        assert.equal(strokes(X25.gallows(0)), 0); assert.equal(strokes(X25.gallows(7)), 7, 'le trésor : 7 erreurs, dessin entier');
        assert.equal(strokes(M.gallows(6, 6)), 7, '6 sur 6 : dessin entier'); assert.equal(strokes(M.gallows(10, 10)), 7, '10 sur 10 : dessin entier');
        assert.ok(strokes(M.gallows(5, 10)) < strokes(M.gallows(5, 6)), 'à 5 erreurs, moins de traits quand on en permet 10');
        assert.match(M.gallows(2, 8), /2.*8/);
    });

    console.log('🔀 Anagrammes (moteur)');
    await t('mélange (jamais le mot lui-même), indice, points', () => {
        const o = M.words(PEOPLE, ['first']).find(x => x.l === 'MARGUERITE');
        for (let k = 0; k < 30; k++) { const mix = M.anaMix(o, L.rng('a' + k)); assert.notEqual(mix, o.up); assert.deepEqual([...mix].sort(), [...o.up].sort()); }
        const mix = M.anaMix(o, L.rng('h')); let used = [];
        for (let k = 0; k < o.l.length; k++) used = M.anaHint(mix, used, o.l);
        assert.equal(used.map(i => mix[i]).join(''), o.l, 'les indices, l’un après l’autre, donnent le mot');
        // un indice garde les bonnes lettres déjà posées et remplace les mauvaises
        const wrong = [mix.indexOf('Z') >= 0 ? mix.indexOf('Z') : [...mix].findIndex(c => c !== o.l[0])];
        assert.equal(mix[M.anaHint(mix, wrong, o.l)[0]], o.l[0]);
        assert.equal(M.anaPoints(false, 3, 60, 0), 0); assert.equal(M.anaPoints(true, 0, 60, 0), 20); assert.equal(M.anaPoints(true, 60, 60, 0), 10);
        assert.equal(M.anaPoints(true, 0, 60, 1), 17); assert.ok(M.anaPoints(true, 500, 0, 9) >= 1, 'au moins un point');
        assert.ok(M.anaAiTime(8, 'difficile', () => 0.5) < M.anaAiTime(8, 'facile', () => 0.5));
    });

    console.log('🔢 Code secret (moteur)');
    await t('bien placés et mal placés (avec les chiffres en double)', () => {
        assert.deepEqual(M.codeFeedback('1874', '1874'), {b: 4, w: 0});
        assert.deepEqual(M.codeFeedback('1874', '1748'), {b: 1, w: 3});
        assert.deepEqual(M.codeFeedback('1874', '1111'), {b: 1, w: 0});
        assert.deepEqual(M.codeFeedback('1123', '3211'), {b: 0, w: 4});
        assert.deepEqual(M.codeFeedback('14031874', '03141874'), {b: 4, w: 4});
    });
    await t('dates valides (29 février des années bissextiles) ; dates de l’arbre en code', () => {
        assert.ok(M.codeValid('1874', 'annee')); assert.ok(!M.codeValid('0874', 'annee')); assert.ok(!M.codeValid('187', 'annee'));
        assert.ok(M.codeValid('031874', 'mois')); assert.ok(!M.codeValid('131874', 'mois'));
        assert.ok(M.codeValid('29021904', 'jour')); assert.ok(!M.codeValid('29021900', 'jour'), '1900 n’est pas bissextile'); assert.ok(M.codeValid('29022000', 'jour')); assert.ok(!M.codeValid('31041870', 'jour'));
        assert.equal(M.codeOf({y: 1874, m: 3, d: 14}, 'jour'), '14031874'); assert.equal(M.codeOf({y: 1874, m: 3}, 'mois'), '031874'); assert.equal(M.codeOf({y: 1874}, 'annee'), '1874');
        assert.ok(!M.codeOf({y: 1874}, 'jour'), 'pas de jour : pas de date entière');
        assert.equal(M.codeFmt('14031874', 'jour'), '14/03/1874'); assert.equal(M.codeFmt('03', 'mois'), '03/____');
        assert.deepEqual(M.CODE_LEN, {annee: 4, mois: 6, jour: 8});
    });
    await t('l’ordinateur : toujours une date possible, il trouve une année en moins de 10 essais et une date entière en moins de 12', () => {
        for (const [level, secrets, max] of [['annee', ['1874', '1702', '1999', '1066'], 10], ['mois', ['031874', '121789'], 12], ['jour', ['14031874', '01011800'], 12]]) {
            for (const s of secrets) {
                const hist = []; let n = 0, t0 = Date.now();
                while (n < max) { const g = M.codeAi(hist, level, 'difficile', L.rng(s + n)); assert.ok(M.codeValid(g, level), `${g} valide`); const f = M.codeFeedback(s, g); hist.push({g, ...f}); n++; if (f.b === s.length) break; }
                assert.equal(hist[hist.length - 1].g, s, `${level} ${s} trouvé en ${n}`);
                assert.ok(Date.now() - t0 < 8000, `${level} : ${Date.now() - t0} ms`);
            }
        }
        // le niveau moyen ne propose que des dates encore possibles
        const hist = [{g: '1800', ...M.codeFeedback('1874', '1800')}], g = M.codeAi(hist, 'annee', 'moyen', L.rng('m'));
        assert.deepEqual(M.codeFeedback(g, '1800'), {b: hist[0].b, w: hist[0].w});
    });

    console.log('🧩 Taquin (moteur)');
    await t('mélange toujours soluble et jamais déjà rangé ; glisser une ligne entière ; solution optimale en 3 × 3', () => {
        const solvable = (t, n) => { let inv = 0; const a = t.filter(v => v !== n * n - 1); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) inv++; const row = Math.floor(t.indexOf(n * n - 1) / n); return n % 2 ? inv % 2 === 0 : (inv + (n - 1 - row)) % 2 === 0; };
        for (const n of [3, 4, 5, 6]) for (const lvl of ['facile', 'moyen', 'difficile']) { const m = M.taqMix(n, L.rng(`${n}${lvl}`), lvl); assert.equal(m.length, n * n); assert.ok(!M.taqSolved(m)); assert.ok(solvable(m, n), `${n} ${lvl}`); }
        const t3 = [0, 1, 2, 3, 4, 5, 6, 7, 8]; assert.ok(M.taqSolved(t3));
        const r = M.taqSlideLine(t3, 3, 5); assert.deepEqual(r, {tiles: [0, 1, 2, 3, 4, 8, 6, 7, 5], moved: 1});
        const r2 = M.taqSlideLine(t3, 3, 6); assert.equal(r2.moved, 2, 'deux carrés d’un coup'); assert.deepEqual(r2.tiles, [0, 1, 2, 3, 4, 5, 8, 6, 7]);
        assert.deepEqual(M.taqSlideLine(t3, 3, 2).tiles, [0, 1, 8, 3, 4, 2, 6, 7, 5], 'une colonne aussi');
        assert.equal(M.taqSlideLine(t3, 3, 0), null, 'pas dans la ligne ni la colonne de la case vide');
        // la plus dure des positions du 3 × 3 demande 31 coups
        const hard = [8, 6, 7, 2, 5, 4, 3, 0, 1].map(v => (v === 0 ? 8 : v - 1)); // « 8 6 7 / 2 5 4 / 3 _ 1 »
        const p = M.taqSolve(hard, 3, {cap: 200000}); assert.equal(p.length, 31);
        let cur = hard; p.forEach(i => { cur = M.taqSlide(cur, 3, i); assert.ok(cur); }); assert.ok(M.taqSolved(cur));
    });
    await t('conseil et ordinateur, du 3 × 3 au 6 × 6 (rapides)', () => {
        for (const n of [3, 4, 5, 6]) {
            const m = M.taqMix(n, L.rng('h' + n), 'difficile'), t0 = Date.now(), h = M.taqHint(m, n);
            assert.ok(M.taqSlide(m, n, h), `${n} : le conseil est un coup possible`); assert.ok(Date.now() - t0 < 4000, `${n} : ${Date.now() - t0} ms`);
            const a = M.taqAiMoves(m, n, 'facile'), d = M.taqAiMoves(m, n, 'difficile'); assert.ok(a >= d && d > 0, `${a} ${d}`);
        }
        // un conseil répété jusqu'au bout range le 3 × 3
        let cur = M.taqMix(3, L.rng('x'), 'moyen'), k = 0; while (!M.taqSolved(cur) && k++ < 60) cur = M.taqSlide(cur, 3, M.taqHint(cur, 3)); assert.ok(M.taqSolved(cur));
    });
    await t('le taquin des trésors (lot 25) utilise le même mélange et le même glissement', () => {
        const m = X25.taquinMix(4, L.rng('lot25')); assert.equal(m.length, 16); assert.ok(!X25.taquinSolved(m));
        const e = m.indexOf(15), nb = e % 4 ? e - 1 : e + 1; assert.ok(X25.taquinSlide(m, 4, nb)); assert.equal(X25.taquinSlide(m, 4, e), null);
    });
    await t('les photos : jamais celle d’un vivant, d’une fiche confidentielle ou d’une personne inconnue', () => {
        const byId = new Map(PEOPLE.map(p => [p.id, p]));
        assert.ok(M.photoOk({src: 'media/a.jpg', people: [1, 2]}, byId)); assert.ok(M.photoOk({src: 'media/a.jpg', people: []}, byId));
        assert.ok(!M.photoOk({src: 'media/a.jpg', people: [1, 98]}, byId)); assert.ok(!M.photoOk({src: 'media/a.jpg', people: [99]}, byId)); assert.ok(!M.photoOk({src: 'media/a.jpg', people: [1234]}, byId));
        assert.ok(!M.photoOk({src: '', people: []}, byId), 'sans image');
    });

    console.log('📐 Tangram (moteur)');
    await t('les 7 pièces font 8 petits carrés ; chaque silhouette est faite des 7 pièces, sans chevauchement', () => {
        assert.deepEqual(M.SET, ['LT', 'LT', 'MT', 'ST', 'ST', 'SQ', 'PA']);
        assert.equal(M.SET.reduce((s, k) => s + M.AREA[k], 0), 8);
        const keys = M.SILS.map(s => s.k); ['maison', 'arbre', 'personne', 'carre'].forEach(k => assert.ok(keys.includes(k), k));
        assert.ok(M.SILS.filter(s => s.fam).length >= 3, 'les silhouettes « famille »');
        for (const s of M.SILS) {
            assert.deepEqual([...s.kinds].sort(), [...M.SET].sort(), `${s.k} : les 7 pièces`);
            assert.ok(s.sol.every(Boolean), `${s.k} : chaque pièce de la silhouette est une vraie pièce tournée ou retournée`);
            const ck = M.tanCheck(s.sol, s.polys); assert.ok(ck.ok && ck.overlap === 0 && ck.match > 0.999, `${s.k} : ${JSON.stringify(ck)}`);
        }
    });
    await t('vérification : une pièce manquante, déplacée ou qui chevauche ne passe pas ; construite ailleurs, si', () => {
        const s = M.SILS.find(x => x.k === 'maison');
        assert.ok(!M.tanCheck(s.sol.slice(1), s.polys).ok, 'une pièce manque');
        const moved = s.sol.map((p, i) => (i === 0 ? {...p, x: p.x + 0.6} : p)); assert.ok(!M.tanCheck(moved, s.polys).ok, 'une pièce déplacée');
        const overlap = s.sol.map((p, i) => (i === 3 ? {...s.sol[4]} : p)); assert.ok(!M.tanCheck(overlap, s.polys).ok, 'deux pièces l’une sur l’autre');
        assert.ok(M.tanCheck(s.sol.map(p => ({...p, x: p.x + 3.25, y: p.y - 1.5})), s.polys).ok, 'la même forme, plus loin');
        // tourner de 8 huitièmes revient au même ; retourner deux fois aussi
        const p = {k: 'PA', x: 1, y: 1, r: 3, f: 1}; assert.deepEqual(M.tanPoly({...p, r: 11}).map(q => q.map(v => v.toFixed(6))), M.tanPoly(p).map(q => q.map(v => v.toFixed(6))));
        assert.notDeepEqual(M.tanPoly({...p, f: 0}).map(q => q.map(v => v.toFixed(6))), M.tanPoly(p).map(q => q.map(v => v.toFixed(6))), 'le parallélogramme retourné change');
    });
    await t('aimantation : un coin près d’un autre coin s’y colle ; loin, rien ; pièce bien placée reconnue', () => {
        const s = M.SILS.find(x => x.k === 'maison'), want = s.sol[0];
        const near = {...want, x: want.x + 0.12, y: want.y - 0.1}, [dx, dy] = M.tanSnap(near, s.polys.flat());
        assert.ok(Math.abs(near.x + dx - want.x) < 1e-6 && Math.abs(near.y + dy - want.y) < 1e-6, 'recollée sur la silhouette');
        assert.deepEqual(M.tanSnap({...want, x: want.x + 2, y: want.y + 2}, s.polys[0]), [0, 0]);
        assert.ok(M.tanPlaced({...want, x: want.x + 1, y: want.y + 2}, s, 1, 2)); assert.ok(!M.tanPlaced({...want, x: want.x + 1.5, y: want.y + 2}, s, 1, 2));
        assert.ok(M.tanAiTime('difficile') < M.tanAiTime('facile'));
    });

    console.log('🌐 Traductions');
    await t('chaque texte des fichiers des jeux, chaque pluriel, chaque nom de silhouette et de pièce a sa traduction dans les 7 langues', () => {
        const X = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const FILES = ['app-jeu-mots.js', 'app-jeu-mots2.js', 'app-jeu-mots-moteur.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
        const extra = [...M.SILS.map(s => s.name), 'Grand triangle', 'Triangle moyen', 'Petit triangle', 'Carré', 'Parallélogramme', '🔎 Mot mystère de la famille', '🪢 Pendu des noms de la famille',
            '🔀 Anagrammes des prénoms', '🔢 Code secret des dates', '🧩 Taquin d’une photo de famille', '📐 Tangram', 'Un mot choisi par un joueur'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rk = /\b(desc|label|title|short|eyebrow|rulesHint|namePh|name|hint):\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rk.exec(src))) { const s = un(m[2]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rp = /\bplural\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rp.exec(src))) { const s = un(m[1]); if (!dict[s] || typeof dict[s] !== 'object') miss.push(`${path.basename(f)} pluriel ${s}`); }
            }
            extra.forEach(s => { if (dict[s] == null) miss.push(s); });
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
        }
    });

    if (!process.env.NOBROWSER) await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-mots-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    for (const f of ['ferme.png', 'vivant.png']) fs.writeFileSync(path.join(dir, 'media', f), PNG);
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
$p->exec("INSERT INTO media(title,filename,media_type) VALUES('La ferme','ferme.png','image')"); $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?, 'person', ?)")->execute([(int) $p->lastInsertId(), $ids[0]]);
$p->exec("INSERT INTO media(title,filename,media_type) VALUES('Photo du vivant','vivant.png','image')"); $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?, 'person', ?)")->execute([(int) $p->lastInsertId(), $vivant]);
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Cachée','Secrète','female','deceased',1)");
for ($i = 0; $i < 6; $i++) { $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)')->execute([$ids[2 * $i], $ids[2 * $i + 1]]); $f = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,family_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['family', $f, $tag('MARR'), (string) (1730 + $i * 9), 1730 + $i * 9, $place('Auch')]); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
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
        const KEYS = ['motmystere', 'pendu', 'anagrammes', 'codedate', 'taquin', 'tangram'];
        const boot = async () => {
            await page.goto(base);
            await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)) && window.LCNDA_MOTS, KEYS, {timeout: 30000});
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('lcnda-jeux-famille-v1'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector('select[name="variant"]');
        };
        await boot();
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const setup = async key => {
            await J(() => localStorage.removeItem('lcnda-jeux-famille-v1')); // pas plus de 10 parties gardées : on repart de zéro
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
            if (await page.$('[data-jf-seg="scope"][data-v="all"]')) await page.click('[data-jf-seg="scope"][data-v="all"]');
        };
        const seg = (k, v) => page.click(`#jf-setup-form [data-jf-seg="${k}"][data-v="${v}"]`);
        const players = async n => { while (await page.$$eval('.jf-player', l => l.length) > n) await page.click('.jf-player:last-child [data-jf-pdel]'); while (await page.$$eval('.jf-player', l => l.length) < n) await page.click('[data-jf-padd]'); };
        const ai = (i, lvl) => page.selectOption(`.jf-player[data-i="${i}"] select[name="pai"]`, lvl);
        const startGame = async (key, sel) => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector(`[data-jf-play] ${sel}`); const g = await game(); assert.equal(g.kind, key); return g; };
        const focusPage = () => page.click('[data-jf-play] .goose-status');
        const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        const cell = (r, c) => `.jmo-grid .jmo-cell[data-r="${r}"][data-c="${c}"]`;
        const cellsOf = p => Array.from({length: p.l.length}, (_, i) => [p.r + p.dr * i, p.c + p.dc * i]);

        await t('les 6 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'morpion', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🔎 Mot mystère seul : deux clics, un glissé, ↶, 💡, le mot mystère, la partie rouverte depuis la colonne de gauche', async () => {
            await setup('motmystere'); await players(1); await seg('level', 'facile');
            const g0 = await startGame('motmystere', '.jmo-grid'); watch = true;
            assert.ok(g0.placed.length >= 4); assert.ok(g0.placed.every(p => [[0, 1], [1, 0]].some(([a, b]) => a === p.dr && b === p.dc)), 'facile : → et ↓');
            assert.ok(!g0.placed.some(p => /VIVANT|TOUJOURS|ASTRONAUTE|CACHEE|SECRETE|VIVANTVILLE/.test(p.l)), 'ni vivant ni confidentiel');
            assert.equal(await page.$$eval('.jmo-cell', l => l.length), g0.n * g0.n);
            // un mot : la première lettre puis la dernière
            const p0 = g0.placed[0], c0 = cellsOf(p0);
            await page.click(cell(...c0[0])); await page.click(cell(...c0[c0.length - 1]));
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].placed[0].f === 0);
            assert.equal(await page.$$eval('.jmo-cell.is-found', l => l.length) >= p0.l.length, true);
            // un autre : glissé à la souris, de la dernière lettre à la première (à l'envers aussi)
            const p1 = g0.placed[1], c1 = cellsOf(p1), box = async rc => { const b = await page.$eval(cell(...rc), e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); return b; };
            const [ax, ay] = await box(c1[c1.length - 1]), [bx, by] = await box(c1[0]);
            await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move((ax + bx) / 2, (ay + by) / 2, {steps: 4}); await page.mouse.move(bx, by, {steps: 4}); await page.mouse.up();
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].placed[1].f === 0);
            // une ligne qui n'est pas un mot
            const free = [[0, 0], [0, 1]]; // deux cases : jamais un mot (3 lettres au moins)
            await page.click(cell(...free[0])); await page.click(cell(...free[1]));
            assert.match(await page.textContent('[data-jf-play]'), /Pas de mot ici/);
            assert.equal((await game()).scores[0], p0.l.length + p1.l.length);
            // ↶ : le dernier mot trouvé revient
            await page.click('[data-jp-undo]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].placed[1].f === -1);
            // 💡 : une lettre entourée, le premier d'un mot pas encore trouvé
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jmo-cell.is-hint');
            const hint = await page.$eval('.jmo-cell.is-hint', e => [Number(e.dataset.r), Number(e.dataset.c)]);
            assert.ok(g0.placed.some((p, i) => i !== 0 && p.r === hint[0] && p.c === hint[1]), 'la première lettre d’un mot restant');
            // la partie rouverte depuis la colonne de gauche : là où on en était
            await page.click(`[data-jf-open="${g0.id}"]`); await page.waitForSelector('.jmo-grid');
            assert.equal(await page.$$eval('.jmo-list .is-done', l => l.length), 1);
            // tous les autres mots, au clavier (flèches + Entrée) pour l'un d'eux
            const g1 = await game();
            for (const [i, p] of g1.placed.entries()) {
                if (p.f >= 0) continue; const cs = cellsOf(p);
                await page.click(cell(...cs[0])); await page.click(cell(...cs[cs.length - 1]));
                await page.waitForFunction(k => window.LCNDA_JEUX_FAMILLE._games()[0].placed[k].f === 0, i);
            }
            const g2 = await game();
            if (g2.mystery) {
                assert.equal(g2.finished, false, 'il reste le mot mystère');
                await page.fill('[data-jmo-mys] input[name="mys"]', 'zzzz'); await page.click('[data-jmo-mys] [type=submit]');
                assert.match(await page.textContent('[data-jf-play]'), /pas le mot mystère/);
                await page.fill('[data-jmo-mys] input[name="mys"]', g2.mystery.w.toLowerCase()); await page.click('[data-jmo-mys] [type=submit]');
            }
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            assert.match(await page.textContent('[data-jf-play] .goose-status'), /Grille finie en/);
            if (shots) await page.screenshot({path: path.join(shots, 'motmystere-fin.png'), fullPage: true});
            assert.ok(await page.$('[data-jmo-print]'), 'le bouton pour imprimer');
            watch = false;
        });
        await t('🔎 Mot mystère contre l’ordinateur : une erreur passe la main, il trouve tous les mots et gagne', async () => {
            await setup('motmystere'); await players(2); await ai(1, 'difficile'); await seg('level', 'difficile');
            const g0 = await startGame('motmystere', '.jmo-grid'); watch = true;
            const pair = [[0, 0], [0, 1]];
            await page.click(cell(...pair[0])); await page.click(cell(...pair[1]));
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished, null, {timeout: 30000});
            const g = await game(); assert.ok(g.placed.every(p => p.f === 1)); assert.deepEqual(g.winners, [1]);
            watch = false;
        });
        await t('🪢 Pendu seul : l’ordinateur choisit, une erreur, ↶, 💡, trois mots au clavier, le record', async () => {
            await setup('pendu'); await players(1); await seg('rounds', 3); await seg('level', 'moyen');
            await startGame('pendu', '.jmo-keys'); watch = true;
            for (let k = 0; k < 3; k++) {
                await page.waitForSelector('.jmo-keys');
                const g = await game(); assert.equal(g.phase, 'play');
                assert.ok(!/VIVANT|TOUJOURS|ASTRONAUTE|CACHEE|SECRETE|VIVANTVILLE/.test(g.word.l));
                const letters = [...new Set(g.word.l)], wrong = [...'QWXZKJY'].find(c => !letters.includes(c));
                await focusPage();
                if (k === 0) {
                    await page.click(`[data-jhg-k="${wrong}"]`); assert.equal((await game()).st.miss.length, 1);
                    assert.equal(await page.$eval(`[data-jhg-k="${wrong}"]`, b => b.disabled || b.classList.contains('is-ko')), true);
                    await page.click('[data-jp-undo]'); assert.equal((await game()).st.miss.length, 0, '↶ défait la lettre');
                    await page.click('[data-jp-hint]'); assert.equal((await game()).st.found.length, 1, '💡 dévoile une lettre');
                }
                for (const c of letters) { if ((await game()).phase !== 'play') break; await page.keyboard.press(c.toLowerCase()); }
                await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'end');
                if (k < 2) { await page.click('[data-jhg-next]'); }
            }
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            const g = await game(); assert.equal(g.scores[0], 3); assert.equal(g.played[0], 3);
            if (shots) await page.screenshot({path: path.join(shots, 'pendu-fin.png'), fullPage: true});
            watch = false;
        });
        await t('🪢 Pendu à deux : l’un écrit un mot en secret (caché), l’autre le devine ; puis l’inverse avec un mot de l’arbre', async () => {
            await setup('pendu'); await players(2); await ai(1, ''); await seg('rounds', 3);
            await startGame('pendu', '[data-jhg-open]'); watch = true;
            await page.click('[data-jhg-open]'); await page.waitForSelector('[data-jhg-set]');
            assert.equal(await page.$eval('[data-jhg-set] input[name="free"]', e => e.type), 'password', 'le mot reste caché');
            const opts = await page.$$eval('[data-jhg-set] select[name="pick"] option', l => l.map(o => o.textContent).join(' '));
            assert.ok(!/Vivant|Toujours|Cachée|Secrète|astronaute/i.test(opts), 'la liste : jamais un vivant ni une fiche confidentielle');
            await page.fill('[data-jhg-set] input[name="free"]', 'Valombre'); await page.click('[data-jhg-set] [type=submit]');
            await page.waitForSelector('.jmo-keys');
            let g = await game(); assert.equal(g.word.l, 'VALOMBRE'); assert.equal(g.word.kind, 'free');
            for (const c of 'VALOMBRE') await page.click(`[data-jhg-k="${c}"]:not([disabled])`).catch(() => {});
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'end');
            g = await game(); assert.equal(g.scores[0], 1);
            await page.click('[data-jhg-next]'); await page.click('[data-jhg-open]'); await page.click('[data-jhg-rand]'); await page.waitForSelector('.jmo-keys');
            g = await game(); assert.equal(g.k, 1); assert.equal(g.phase, 'play');
            watch = false;
        });
        await t('🪢 Pendu contre l’ordinateur : il devine le mot qu’on lui donne', async () => {
            await setup('pendu'); await players(2); await ai(1, 'difficile'); await seg('rounds', 3);
            await startGame('pendu', '.jmo-keys'); watch = true;
            // je devine le premier (choisi par l'ordinateur), puis je lui donne le mien
            let g = await game(); for (const c of new Set(g.word.l)) { if ((await game()).phase !== 'play') break; await page.click(`[data-jhg-k="${c}"]`); }
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'end'); await page.click('[data-jhg-next]');
            await page.click('[data-jhg-open]'); await page.selectOption('[data-jhg-set] select[name="pick"]', {index: 2}); await page.click('[data-jhg-set] [type=submit]');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'end', null, {timeout: 20000});
            g = await game(); assert.equal(g.played[1], 1, 'l’ordinateur a joué son mot');
            watch = false;
        });
        await t('🔀 Anagrammes seul : toucher les lettres, une erreur, ⌫, 💡, au clavier, passer, la fin', async () => {
            await setup('anagrammes'); await players(1); await seg('count', 5); await seg('limit', 0);
            const g0 = await startGame('anagrammes', '.jmo-tiles'); watch = true;
            assert.equal(g0.list.length, 5); assert.ok(g0.list.every(o => o.kind === 'first'));
            assert.ok(g0.list.every((o, i) => g0.mixes[i] !== o.up && [...g0.mixes[i]].sort().join() === [...o.up].sort().join()));
            const play = async (i, way) => {
                const g = await game(), mix = g.mixes[i], word = g.list[i].l, used = g.used.slice(), rest = word.slice(used.length); // les lettres déjà posées par 💡
                const order = [...rest].map(ch => { const j = [...mix].findIndex((m, k) => m === ch && !used.includes(k)); used.push(j); return j; });
                if (way === 'clic') for (const j of order) await page.click(`[data-jan-i="${j}"]`);
                else { await focusPage(); for (const ch of rest) await page.keyboard.press(ch.toLowerCase()); }
                await page.waitForFunction(k => window.LCNDA_JEUX_FAMILLE._games()[0].results.length > k, i);
            };
            // une lettre de travers puis ⌫ ; puis le mot
            const g = await game(), w0 = g.list[0].l, wrong = [...g.mixes[0]].findIndex(ch => ch !== w0[0]);
            await page.click(`[data-jan-i="${wrong}"]`); assert.ok(await page.$(`[data-jan-i="${wrong}"][disabled]`)); await page.click('[data-jan-back]'); assert.ok(!await page.$(`[data-jan-i="${wrong}"][disabled]`), '⌫ rend la lettre');
            await play(0, 'clic'); let gg = await game(); assert.equal(gg.results[0].who, 0); assert.ok(gg.scores[0] >= 10);
            await page.click('[data-jan-next]');
            await page.click('[data-jp-hint]'); await page.waitForTimeout(100); assert.ok(await page.$('.jmo-tile[disabled]'), '💡 pose la première lettre');
            await play(1, 'clavier'); gg = await game(); assert.ok(gg.results[1].pts < 20, 'l’indice coûte des points');
            await page.click('[data-jan-next]'); await page.click('[data-jan-skip]'); await page.waitForSelector('[data-jan-next]');
            gg = await game(); assert.equal(gg.results[2].who, -1); assert.equal(gg.results[2].pts, 0);
            await page.click('[data-jan-next]'); await play(3, 'clic'); await page.click('[data-jan-next]'); await play(4, 'clavier');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            if (shots) await page.screenshot({path: path.join(shots, 'anagrammes-fin.png'), fullPage: true});
            watch = false;
        });
        await t('🔢 Code secret seul : un essai faux (bien / mal placés), ↶, 💡, le bon essai au clavier', async () => {
            await setup('codedate'); await players(1); await seg('level', 'annee'); await seg('rounds', 1);
            await startGame('codedate', '.jcd-pad'); watch = true;
            const g = await game(), code = g.secret.code; assert.match(code, /^\d{4}$/); assert.notEqual(code, '1990', 'jamais la naissance d’un vivant');
            const wrong = code === '1800' ? '1801' : '1800';
            for (const d of wrong) await page.click(`.jcd-pad [data-jcd-d="${d}"]`);
            await page.click('.jcd-pad [data-jcd-go]');
            let gg = await game(); assert.equal(gg.tries.length, 1); assert.deepEqual([gg.tries[0].b, gg.tries[0].w], [M.codeFeedback(code, wrong).b, M.codeFeedback(code, wrong).w]);
            assert.equal(await page.$$eval('.jcd-tries li', l => l.length), 1);
            await page.click('[data-jp-undo]'); gg = await game(); assert.equal(gg.tries.length, 0, '↶ défait l’essai');
            await page.click('[data-jp-hint]'); gg = await game(); assert.equal(gg.reveal.length, 1, '💡 dévoile un chiffre');
            await focusPage(); for (const d of code) await page.keyboard.press(d); await page.keyboard.press('Enter');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            gg = await game(); assert.equal(gg.found[0], 1); assert.equal(gg.scores[0], 1);
            if (shots) await page.screenshot({path: path.join(shots, 'codedate-fin.png'), fullPage: true});
            watch = false;
        });
        await t('🔢 Code secret contre l’ordinateur : il me donne une date, je lui en donne une, il la trouve', async () => {
            await setup('codedate'); await players(2); await ai(1, 'difficile'); await seg('rounds', 1); await seg('level', 'annee');
            await startGame('codedate', '.jcd-pad'); watch = true;
            const code = (await game()).secret.code; await focusPage(); for (const d of code) await page.keyboard.press(d); await page.keyboard.press('Enter');
            await page.waitForSelector('[data-jcd-next]'); await page.click('[data-jcd-next]');
            await page.click('[data-jcd-open]'); await page.waitForSelector('[data-jcd-set]');
            assert.equal(await page.$eval('[data-jcd-set] input[name="free"]', e => e.type), 'password');
            await page.fill('[data-jcd-set] input[name="free"]', '1874'); await page.click('[data-jcd-set] [type=submit]');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished, null, {timeout: 30000});
            const g = await game(); assert.equal(g.found[1], 1, 'l’ordinateur trouve 1874'); assert.ok(g.scores[1] <= 10);
            watch = false;
        });
        await t('🧩 Taquin : les photos des vivants écartées ; un portrait ; des numéros rangés au clic, ↶, 💡, la fin', async () => {
            await setup('taquin'); await players(1); await seg('img', 'photo');
            await page.waitForSelector('select[name="jtq-media"]');
            const photos = await page.$$eval('select[name="jtq-media"] option', l => l.map(o => o.textContent));
            assert.deepEqual(photos, ['La ferme'], 'la photo d’un vivant n’est pas proposée');
            await seg('img', 'portrait'); await page.waitForSelector('select[name="jtq-who"]');
            const who = await page.$$eval('select[name="jtq-who"] option', l => l.map(o => o.textContent).join(' '));
            assert.ok(!/Vivant|Cachée/.test(who) && /MAZAUD|Mazaud/i.test(who));
            await seg('n', 4); let g = await startGame('taquin', '.jtq-grid'); assert.ok(g.img.url, 'le portrait (ou sa carte) sert d’image'); assert.equal(await page.$$eval('.jtq-tile', l => l.length), 16);
            await page.click('[data-jtq-model]'); await page.waitForSelector('.jtq-model');
            // des numéros, 3 × 3 : rangés en suivant la solution
            await setup('taquin'); await players(1); await seg('img', 'numeros'); await seg('n', 3); await seg('level', 'moyen');
            g = await startGame('taquin', '.jtq-grid.is-num'); watch = true;
            assert.equal(await page.$eval('.jtq-grid', e => e.textContent.replace(/\s/g, '').length), 8);
            const empty0 = g.tiles.indexOf(8), nb = [empty0 - 3, empty0 + 3, empty0 % 3 ? empty0 - 1 : -1, empty0 % 3 < 2 ? empty0 + 1 : -1].find(i => i >= 0 && i < 9);
            await page.click(`.jtq-grid [data-i="${nb}"]`); assert.equal((await game()).boards[0].moves, 1);
            await page.click('[data-jp-undo]'); assert.equal((await game()).boards[0].moves, 0, '↶');
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jtq-tile.is-hint');
            const path3 = await J(t => window.LCNDA_MOTS.taqSolve(t, 3), (await game()).tiles);
            assert.equal(Number(await page.$eval('.jtq-tile.is-hint', e => e.dataset.i)) >= 0, true);
            for (const i of path3) await page.click(`.jtq-grid [data-i="${i}"]`);
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            g = await game(); assert.equal(g.boards[0].moves, path3.length);
            assert.match(await page.textContent('[data-jf-play] .goose-status'), /Photo reconstituée/);
            if (shots) await page.screenshot({path: path.join(shots, 'taquin-fin.png'), fullPage: true});
            watch = false;
        });
        await t('🧩 Taquin contre l’ordinateur : les flèches du clavier ; il a son nombre de coups', async () => {
            await setup('taquin'); await players(2); await ai(1, 'facile'); await seg('img', 'numeros'); await seg('n', 3);
            const g = await startGame('taquin', '.jtq-grid'); watch = true;
            assert.ok(g.ai[1] > 0);
            await focusPage(); const before = (await game()).tiles.indexOf(8);
            for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) { await page.keyboard.press(k); if ((await game()).tiles.indexOf(8) !== before) break; }
            assert.ok((await game()).boards[0].moves >= 1, 'une flèche fait glisser un carré');
            watch = false;
        });
        await t('📐 Tangram : 💡 pose des pièces, on tourne, retourne et glisse les autres, la maison est faite', async () => {
            await setup('tangram'); await players(1); await seg('sil', 'maison'); await seg('level', 'moyen'); await seg('hints', 5);
            await startGame('tangram', '.jtg-board'); watch = true;
            assert.equal(await page.$$eval('.jtg-pc', l => l.length), 7);
            for (let k = 0; k < 5; k++) await page.click('[data-jp-hint]');
            let g = await game(); assert.equal(g.hintsLeft, 0);
            const geo = () => J(gg => {
                const T = window.LCNDA_MOTS, sil = T.SILS.find(s => s.k === gg.sil), V = gg.lay === 'v', [, , sw, sh] = sil.box, area = V ? [0, 0, 8, 6.6] : [0, 0, 6.8, 8.5];
                const ox = (area[2] - sw) / 2, oy = (area[3] - sh) / 2, ok = gg.pcs.map(p => T.tanPlaced(p, sil, ox, oy));
                const free = sil.sol.map(s => ({...s, x: s.x + ox, y: s.y + oy})).filter(w => !gg.pcs.some((p, i) => ok[i] && p.k === w.k && Math.hypot(p.x - w.x, p.y - w.y) < 0.05));
                return {ok, free};
            }, g);
            let gm = await geo(); assert.equal(gm.ok.filter(Boolean).length, 5, '5 pièces à leur place'); assert.equal(gm.free.length, 2);
            const toScreen = (x, y) => J(([a, b]) => { const sv = document.querySelector('.jtg-board'), pt = sv.createSVGPoint(); pt.x = a; pt.y = b; const q = pt.matrixTransform(sv.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
            for (let step = 0; step < 2; step++) {
                g = await game(); gm = await geo(); const want = gm.free[0], i = g.pcs.findIndex((p, j) => p.k === want.k && !gm.ok[j]);
                // la choisir (un clic), la tourner et la retourner au clavier
                const [sx, sy] = await toScreen(g.pcs[i].x, g.pcs[i].y); await page.mouse.click(sx, sy);
                if (g.pcs[i].f !== want.f) { await page.keyboard.press('f'); }
                for (let k = 0; k < 8 && (await game()).pcs[i].r !== want.r; k++) await page.keyboard.press('r');
                const p = (await game()).pcs[i]; assert.equal(p.r, want.r); assert.equal(p.f, want.f);
                // la glisser à sa place (l'aimantation fait le reste)
                const [ax, ay] = await toScreen(p.x, p.y), [bx, by] = await toScreen(want.x, want.y);
                await page.mouse.move(ax, ay); await page.mouse.down(); await page.mouse.move((ax + bx) / 2, (ay + by) / 2, {steps: 5}); await page.mouse.move(bx, by, {steps: 5}); await page.mouse.up();
                await page.waitForTimeout(100);
                if (step === 0) { const n0 = (await game()).hist.length; await page.click('[data-jp-undo]'); assert.equal((await game()).hist.length, n0 - 1, '↶');
                    const q = (await game()).pcs[i], [cx, cy] = await toScreen(q.x, q.y); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move((cx + bx) / 2, (cy + by) / 2, {steps: 5}); await page.mouse.move(bx, by, {steps: 5}); await page.mouse.up(); await page.waitForTimeout(100); }
            }
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished, null, {timeout: 5000});
            assert.match(await page.textContent('[data-jf-play] .goose-status'), /Silhouette reproduite|🏆/);
            if (shots) await page.screenshot({path: path.join(shots, 'tangram-fin.png'), fullPage: true});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('mode kiosque : on joue sans rien envoyer', async () => {
            await J(() => document.body.classList.add('is-kiosk')); watch = true;
            await setup('pendu'); await players(1); await startGame('pendu', '.jmo-keys'); await page.click('[data-jhg-k="E"]');
            await setup('tangram'); await players(1); await startGame('tangram', '.jtg-board'); await page.click('[data-jp-hint]');
            await page.waitForTimeout(300); watch = false; assert.deepEqual(posts, []);
            await J(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await J(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const [k, sel] of [['motmystere', '.jmo-grid'], ['pendu', '.jmo-keys'], ['anagrammes', '.jmo-tiles'], ['codedate', '.jcd-pad'], ['taquin', '.jtq-grid'], ['tangram', '.jtg-board']]) {
                    await setup(k); if (k === 'motmystere') await page.click('[data-jf-seg="level"][data-v="facile"]').catch(() => {});
                    const o1 = await overflow(); assert.ok(o1 <= 1, `${k} ${theme} préparation : ${o1}px de trop`);
                    await startGame(k, sel); await page.waitForTimeout(200);
                    const o2 = await overflow(); assert.ok(o2 <= 1, `${k} ${theme} partie : ${o2}px de trop`);
                    if (k === 'tangram') assert.equal((await game()).lay, 'v', 'le tangram en hauteur sur un téléphone');
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
            await J(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 950});
        });
        await t('en anglais : les noms, les réglages et les parties sont traduits', async () => {
            await J(() => localStorage.setItem('lcnda-langue', 'en')); await boot();
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.textContent).join(' | '));
            ['Family mystery word', 'Family names hangman', 'First-name anagrams', 'Secret date code', 'Family photo sliding puzzle', 'Tangram'].forEach(x => assert.ok(opts.includes(x), x));
            const french = /Le mot mystère|Trouve les mots|propose une lettre|Remets|Reconstitue|Reproduis la silhouette|Glisse les pièces|Les mots|bien placé/;
            for (const [k, sel] of [['motmystere', '.jmo-grid'], ['pendu', '.jmo-keys'], ['codedate', '.jcd-pad'], ['taquin', '.jtq-grid'], ['tangram', '.jtg-board']]) {
                await setup(k); assert.ok(!french.test(await page.$eval('#jf-setup-form', e => e.textContent)), `${k} : réglages en anglais`);
                await startGame(k, sel); const txt = await page.$eval('[data-jf-play]', e => e.textContent);
                assert.ok(!french.test(txt), `${k} : ${(txt.match(french) || [])[0]}`);
            }
            await J(() => localStorage.removeItem('lcnda-langue')); await boot();
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
