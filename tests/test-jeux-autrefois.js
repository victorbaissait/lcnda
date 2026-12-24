'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 4 jeux d'autrefois : 💍 Bésigue, 🦊 Le renard et les poules, ⛁ Alquerque, ☗ Échecs japonais (shogi).
 *     node tests/test-jeux-autrefois.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (require) : renard (départ, poules qui ne reculent pas, sauts enchaînés du renard, diagonales en option,
 *    poulailler rempli, renard enfermé, renard qui mange assez) ; alquerque (départ, pas en arrière interdit, prise en arrière permise,
 *    rafle obligatoire et complète ou libre) ; shogi (comptes « perft » de référence 30 / 900 / 25 470, promotion permise ou obligée,
 *    pièce prise dans la main, parachutage : deux pions sur une colonne, pièce bloquée, mat par un pion posé interdits, mat) ;
 *    bésigue (donne de 64 cartes, annonces et leurs points, une carte jamais deux fois à la même sorte, le 7 d'atout, les 8 derniers plis,
 *    brisques et dernier pli, parties entières à tous les niveaux sans carte perdue). Pour chaque jeu, l'ordinateur « difficile » bat
 *    nettement le « facile ». Les textes ont leur traduction dans les 7 langues.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (clics, ↶, ordinateur qui répond,
 *    rafle à plusieurs sauts, promotion et parachutage, annonces du bésigue, bésigue à deux avec les mains cachées), reprise après
 *    rechargement, règles avec l'histoire et le lien ↗ Wikipédia, aucun POST, 390 px clair et sombre sans débordement, anglais,
 *    kiosque, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const F = require('../assets/js/app-jeu-plateau5-renard-moteur.js');
const A = require('../assets/js/app-jeu-plateau5-alquerque-moteur.js');
const X = require('../assets/js/app-jeu-plateau5-shogi-moteur.js');
global.window = globalThis;
require('../assets/js/app-jeu-patience-regles.js');
require('../assets/js/app-jeu-cartes-regles.js');
require('../assets/js/app-jeu-cartes-regles5.js');
const C = globalThis.LCNDA_CARTES, BE = C.get('besigue').E;
delete global.window; // les moteurs de plateau restent ceux de require()

let failures = 0;
async function t(name, fn) { if (process.env.ONLY && !new RegExp(process.env.ONLY).test(name)) return; try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['renard', 'alquerque', 'shogi'];
/** une partie entre deux niveaux, profondeur fixée (et non le temps) : le même résultat sur toute machine ; rend le gagnant (niveau) */
function duel(E, s, lv, seed, deep, guard = 400) {
    const R = L.rng(seed); let g = 0;
    while (!s.over && g++ < guard) {
        const lvl = lv[s.turn], r = E.bestMove(s, {level: lvl, rand: R, ms: 1e9, depth: lvl === 'difficile' ? deep : 0}), m = r && r.move !== undefined && r.score !== undefined ? r.move : r;
        assert.ok(E.play(s, m), 'coup légal');
    }
    return s.winner >= 0 ? lv[s.winner] : 'nul';
}

(async () => {
    console.log('🦊 Le renard et les poules (moteur)');
    const rb = (cells, turn = 0, diag = false) => { const s = F.create({diag}); for (let i = 0; i < F.N; i++) if (s.b[i] !== '#') s.b[i] = ''; Object.entries(cells).forEach(([i, v]) => { s.b[Number(i)] = v; }); s.turn = turn; s.keys = [F.key(s)]; return s; };
    const at = F.at, HENS6 = {[at(5, 2)]: 'P', [at(5, 3)]: 'P', [at(5, 4)]: 'P', [at(6, 2)]: 'P', [at(6, 3)]: 'P', [at(6, 4)]: 'P'};
    await t('départ : la croix de 33 trous, 13 poules en bas, le renard au milieu ; les poules commencent et ne reculent jamais', () => {
        const s = F.create(); assert.equal(s.b.filter(v => v !== '#').length, 33); assert.equal(F.geese(s), 13); assert.equal(F.fox(s), at(2, 3)); assert.equal(s.turn, 0);
        const l = F.legal(s); assert.ok(l.length > 0 && l.every(m => s.b[m.from] === 'P' && F.rc(F.dest(m))[0] <= F.rc(m.from)[0]));
        const b = rb({[at(3, 3)]: 'P', [at(0, 2)]: 'R', ...HENS6}); assert.ok(!F.legal(b).some(m => m.from === at(3, 3) && F.dest(m) === at(4, 3)), 'pas en arrière');
        assert.ok(F.legal(b).some(m => m.from === at(3, 3) && F.dest(m) === at(3, 2)), 'de côté');
        assert.equal(F.COOP.length, 9);
    });
    await t('le renard saute par-dessus une poule, enchaîne les sauts ou s’arrête ; les diagonales en option', () => {
        const s = rb({[at(4, 2)]: 'R', [at(3, 2)]: 'P', [at(2, 3)]: 'P', [at(4, 5)]: 'P', [at(4, 6)]: 'P', [at(3, 6)]: 'P', ...HENS6}, 1);
        const l = F.legal(s);
        assert.ok(l.some(m => m.path.length === 1 && m.path[0] === at(2, 2) && m.caps[0] === at(3, 2)), 'un saut');
        const two = l.find(m => m.path.length === 2); assert.deepEqual(two.path, [at(2, 2), at(2, 4)]); assert.deepEqual(two.caps, [at(3, 2), at(2, 3)]);
        assert.ok(F.play(s, two)); assert.equal(F.geese(s), 9); assert.equal(s.over, false); assert.equal(s.b[at(2, 4)], 'R');
        const d0 = rb({[at(3, 3)]: 'R', ...HENS6, [at(4, 0)]: 'P', [at(4, 1)]: 'P', [at(4, 6)]: 'P'}, 1), d1 = rb({[at(3, 3)]: 'R', ...HENS6, [at(4, 0)]: 'P', [at(4, 1)]: 'P', [at(4, 6)]: 'P'}, 1, true);
        assert.ok(!F.legal(d0).some(m => F.dest(m) === at(2, 2))); assert.ok(F.legal(d1).some(m => F.dest(m) === at(2, 2)), 'en diagonale avec l’option');
    });
    await t('les poules gagnent en remplissant le poulailler ou en enfermant le renard ; le renard gagne quand il reste 8 poules', () => {
        const coop = {}; F.COOP.filter(i => i !== at(2, 2)).forEach(i => { coop[i] = 'P'; });
        const s = rb({...coop, [at(3, 2)]: 'P', [at(4, 6)]: 'R'}); assert.ok(F.play(s, {from: at(3, 2), path: [at(2, 2)]})); assert.deepEqual([s.over, s.winner, s.reason], [true, 0, 'poulailler']);
        const e = rb({[at(0, 2)]: 'R', [at(0, 3)]: 'P', [at(0, 4)]: 'P', [at(1, 3)]: 'P', [at(2, 2)]: 'P', ...HENS6});
        assert.ok(F.play(e, {from: at(1, 3), path: [at(1, 2)]})); assert.deepEqual([e.over, e.winner, e.reason], [true, 0, 'enferme']);
        const m = rb({[at(4, 2)]: 'R', [at(3, 2)]: 'P', [at(4, 5)]: 'P', [at(4, 6)]: 'P', ...HENS6}, 1);
        assert.equal(F.geese(m), 9); assert.ok(F.play(m, {from: at(4, 2), path: [at(2, 2)]})); assert.deepEqual([m.over, m.winner, m.reason], [true, 1, 'mange']);
    });
    await t('l’ordinateur : coups légaux ; le difficile bat nettement le facile, des deux côtés, avec ou sans diagonales', () => {
        let w = 0, n = 0;
        for (const diag of [false, true]) for (let k = 0; k < 6; k++) { const lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; n++; if (duel(F, F.create({diag}), lv, 'rn' + diag + k, 4) === 'difficile') w++; }
        assert.ok(w >= 10, `${w} / ${n}`);
    });

    console.log('⛁ Alquerque (moteur)');
    const ab = (cells, turn = 0, force = true) => { const s = A.create({force}); s.b.fill(-1); Object.entries(cells).forEach(([i, v]) => { s.b[Number(i)] = v; }); s.turn = turn; s.keys = [A.key(s)]; return s; };
    const aa = A.at;
    await t('départ : 12 pièces chacun, le milieu libre ; on avance ou de côté, jamais en arrière ; prendre en arrière est permis', () => {
        const s = A.create(); assert.deepEqual([A.count(s, 0), A.count(s, 1), s.b[aa(2, 2)], s.turn], [12, 12, -1, 0]);
        assert.ok(A.legal(s).every(m => A.dest(m) === aa(2, 2)));
        const b = ab({[aa(2, 2)]: 0, [aa(0, 4)]: 1}); const d = A.legal(b).map(A.dest);
        assert.ok(d.length && d.every(i => A.rc(i)[0] <= 2), 'pas en arrière');
        const c = ab({[aa(2, 2)]: 0, [aa(3, 2)]: 1, [aa(0, 4)]: 1}, 0, false); assert.ok(A.legal(c).some(m => A.dest(m) === aa(4, 2) && m.caps[0] === aa(3, 2)), 'prise en arrière');
        assert.equal(A.dirs(aa(1, 2)).length, 4, 'pas de diagonale sur un point impair'); assert.equal(A.dirs(aa(1, 1)).length, 8);
    });
    await t('prises obligatoires : seulement les rafles complètes ; prises libres : on peut s’arrêter ou ne pas prendre ; plus de pièce = perdu', () => {
        const cells = {[aa(4, 0)]: 0, [aa(3, 0)]: 1, [aa(1, 0)]: 1, [aa(4, 4)]: 0};
        const f = A.legal(ab(cells)); assert.ok(f.length && f.every(m => m.caps.length === 2), JSON.stringify(f)); assert.deepEqual(f[0].path, [aa(2, 0), aa(0, 0)]);
        const o = A.legal(ab(cells, 0, false)); assert.ok(o.some(m => m.caps.length === 1) && o.some(m => !m.caps.length) && o.some(m => m.caps.length === 2));
        const e = ab({[aa(4, 0)]: 0, [aa(3, 0)]: 1}); assert.ok(A.play(e, {from: aa(4, 0), path: [aa(2, 0)]})); assert.deepEqual([e.over, e.winner, e.reason], [true, 0, 'plus']);
    });
    await t('l’ordinateur : coups légaux ; le difficile bat nettement le facile (prises obligatoires ou libres)', () => {
        let w = 0, n = 0;
        for (const force of [true, false]) for (let k = 0; k < 6; k++) { const lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; n++; if (duel(A, A.create({force}), lv, 'aq' + force + k, 4) === 'difficile') w++; }
        assert.ok(w >= 10, `${w} / ${n}`);
    });

    console.log('☗ Échecs japonais (moteur)');
    const perft = (s, d) => { if (!d) return 1; let n = 0; for (const m of X.legal(s)) { const u = X.make(s, m); n += perft(s, d - 1); X.unmake(s, m, u); } return n; };
    const xa = X.at;
    await t('les comptes de référence depuis le départ : 30, 900, 25 470 positions', () => {
        const s = X.create(); assert.deepEqual([1, 2, 3].map(d => perft(s, d)), [30, 900, 25470]); assert.equal(X.toText(s), X.START);
    });
    await t('promotion : permise en entrant dans les 3 rangées d’en face, obligée si la pièce ne pourrait plus bouger', () => {
        const p = X.fromText('k8/9/9/P8/9/9/9/9/8K b -'); const pm = X.legal(p).filter(m => m.from === xa(3, 0)); assert.deepEqual(pm.map(m => m.promo).sort(), [false, true]);
        const q = X.fromText('k8/2P6/9/9/9/9/9/9/8K b -'); assert.deepEqual(X.legal(q).filter(m => m.from === xa(1, 2)).map(m => m.promo), [true], 'le pion sur la dernière rangée se promeut');
        const n = X.fromText('k8/9/9/9/2N6/9/9/9/8K b -'); const nm = X.legal(n).filter(m => m.from === xa(4, 2)); assert.ok(nm.length === 4 && nm.filter(m => m.promo).length === 2);
        const n2 = X.fromText('k8/9/2N6/9/9/9/9/9/8K b -'); assert.ok(X.legal(n2).filter(m => m.from === xa(2, 2)).every(m => m.promo), 'le cavalier sur l’avant-dernière rangée se promeut');
        const r = X.fromText('k8/9/9/9/9/9/9/9/4K3R b -'); assert.ok(X.play(r, {from: xa(8, 8), to: xa(2, 8), promo: true})); assert.equal(r.b[xa(2, 8)], '+R');
    });
    await t('une pièce prise passe dans la main (non promue) ; parachutage : jamais deux pions sur une colonne ni une pièce bloquée', () => {
        const c = X.fromText('k8/9/9/9/4+p4/4R4/9/9/8K b -'); assert.ok(X.play(c, {from: xa(5, 4), to: xa(4, 4)})); assert.equal(c.h[0].P, 1); assert.equal(c.b[xa(4, 4)], 'R');
        const d = X.fromText('k8/9/9/9/9/9/P8/9/8K b PN'); const pd = X.legal(d).filter(m => m.drop === 'P');
        assert.ok(pd.length && !pd.some(m => m.to % 9 === 0), 'nifu'); assert.ok(!pd.some(m => m.to < 9), 'pas de pion sur la dernière rangée');
        const nd = X.legal(d).filter(m => m.drop === 'N'); assert.ok(nd.length && !nd.some(m => m.to < 18), 'pas de cavalier sur les deux dernières rangées');
        assert.ok(X.play(d, {drop: 'N', to: xa(4, 4)})); assert.deepEqual([d.b[xa(4, 4)], d.h[0].N], ['N', 0]);
    });
    await t('mater en posant un pion est interdit ; avec une autre pièce, c’est mat', () => {
        const pos = 'k8/9/G8/9/9/9/9/9/1R5K1 b PG';
        const s = X.fromText(pos); assert.ok(!X.legal(s).some(m => m.drop === 'P' && m.to === xa(1, 0)), 'uchifuzume');
        const free = X.fromText('k8/9/G8/9/9/9/9/9/7K1 b PG'); assert.ok(X.legal(free).some(m => m.drop === 'P' && m.to === xa(1, 0)), 'échec par un pion posé, pas mat : permis');
        const g = X.fromText(pos); const r = X.play(g, {drop: 'G', to: xa(1, 0)}); assert.ok(r); assert.deepEqual([g.over, g.winner, g.reason], [true, 0, 'mat']);
    });
    await t('l’ordinateur : coups légaux ; le difficile bat nettement le facile', () => {
        let w = 0;
        for (let k = 0; k < 4; k++) { const lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; if (duel(X, X.create(), lv, 'sg' + k, 2, 300) === 'difficile') w++; }
        assert.ok(w >= 3, `${w} / 4`);
    });

    console.log('💍 Bésigue (moteur)');
    const cd = (r, s, i) => ({r, s, i});
    /** une donne arrangée : la main du joueur 0, l'atout, la phase */
    const arranged = (hand, trump = 3, phase = 'meld') => { const st = C.create('besigue', {seed: 'arr'}); st.hands[0] = hand; st.trump = trump; st.phase = phase; st.turn = 0; st.shown = [[], []]; st.used = {}; st.total = [0, 0]; st.sc = [0, 0]; return st; };
    const has = (st, k, s, pts) => BE.melds(st, 0).some(m => m.k === k && (s == null || m.s === s) && m.pts === pts);
    /** une partie jouée par l'ordinateur jusqu'au bout, en vérifiant les 64 cartes à chaque coup */
    function playOut(st) {
        let n = 0;
        while (!st.over && n++ < 40000) {
            if (st.phase === 'end') { assert.ok(C.next(st)); continue; }
            const a = C.ai(st); assert.ok(a && C.isLegal(st, a), `coup permis ${JSON.stringify(a)}`);
            assert.ok(C.play(st, a).ok);
            const ids = [...st.hands[0], ...st.hands[1], ...st.talon, ...(st.turned ? [st.turned] : []), ...st.won[0], ...st.won[1], ...st.trick.map(x => x.c)].map(c => c.i);
            assert.equal(ids.length, 64); assert.equal(new Set(ids).size, 64, 'aucune carte perdue ni en double');
        }
        assert.ok(st.over, 'la partie va au bout'); return st;
    }
    await t('la donne : 64 cartes, 8 chacun, la carte retournée donne l’atout ; même graine = même donne', () => {
        const st = C.create('besigue', {seed: 'd1'}); assert.deepEqual(st.hands.map(h => h.length), [8, 8]); assert.equal(st.talon.length, 47); assert.equal(st.trump, st.turned.s);
        assert.equal(JSON.stringify(C.create('besigue', {seed: 'd1'})), JSON.stringify(st)); assert.notEqual(JSON.stringify(C.create('besigue', {seed: 'd2'}).hands), JSON.stringify(st.hands));
        assert.equal(C.get('besigue').deck, 64); assert.deepEqual(C.get('besigue').players, [2]); assert.equal(C.get('besigue').humans, 2);
    });
    await t('les annonces : mariage 20 (d’atout 40), bésigue 40, double bésigue 500, quatre As 100, quinte d’atout 250', () => {
        const st = arranged([cd(13, 0, 0), cd(12, 0, 1), cd(12, 2, 2), cd(11, 1, 3), cd(12, 2, 34), cd(11, 1, 35), cd(13, 3, 4), cd(12, 3, 5), cd(1, 3, 6), cd(10, 3, 7), cd(11, 3, 8)]);
        assert.ok(has(st, 'mariage', 0, 20)); assert.ok(has(st, 'mariage', 3, 40)); assert.ok(has(st, 'besigue', -1, 40)); assert.ok(has(st, 'double', -1, 500)); assert.ok(has(st, 'quinte', 3, 250));
        const q = arranged([cd(1, 0, 0), cd(1, 1, 1), cd(1, 2, 2), cd(1, 0, 32)]); assert.ok(has(q, 'quatre', 1, 100));
        const k = arranged([cd(13, 0, 0), cd(13, 1, 1), cd(13, 2, 2), cd(13, 3, 3)]); assert.ok(has(k, 'quatre', 13, 80));
    });
    await t('annoncer : les points, les cartes posées devant soi, puis on pioche ; jamais deux fois la même sorte avec la même carte', () => {
        const st = arranged([cd(12, 2, 2), cd(11, 1, 3), cd(7, 0, 9), cd(8, 0, 10), cd(9, 0, 11), cd(8, 1, 12), cd(9, 1, 13)]);
        st.hands[1] = st.hands[1].slice(0, 7);
        assert.ok(C.play(st, {t: 'meld', k: 'besigue', s: -1}).ok); assert.equal(st.total[0], 40); assert.deepEqual(st.shown[0].sort(), [2, 3]);
        assert.equal(st.phase, 'play'); assert.deepEqual(st.hands.map(h => h.length), [8, 8], 'chacun a pioché');
        st.phase = 'meld'; assert.ok(!has(st, 'besigue', -1, 40), 'pas deux fois le même bésigue');
        assert.equal(C.play(st, {t: 'meld', k: 'besigue', s: -1}).ok, false);
        const m = arranged([cd(13, 3, 4), cd(12, 3, 5), cd(1, 3, 6), cd(10, 3, 7), cd(11, 3, 8)]);
        assert.ok(C.play(m, {t: 'meld', k: 'mariage', s: 3}).ok); m.phase = 'meld'; assert.ok(has(m, 'quinte', 3, 250), 'la quinte après le mariage d’atout');
        const n = arranged([cd(13, 3, 4), cd(12, 3, 5), cd(1, 3, 6), cd(10, 3, 7), cd(11, 3, 8)]);
        assert.ok(C.play(n, {t: 'meld', k: 'quinte', s: 3}).ok); n.phase = 'meld'; assert.ok(!has(n, 'mariage', 3, 40), 'pas de mariage d’atout après la quinte');
    });
    await t('le 7 d’atout : 10 points, échangé contre la carte retournée', () => {
        const st = arranged([cd(7, 3, 9), cd(8, 0, 10)]); st.turned = cd(1, 3, 40); st.hands[1] = st.hands[1].slice(0, 7);
        assert.ok(C.legal(st).some(a => a.t === 'seven')); assert.ok(C.play(st, {t: 'seven'}).ok);
        assert.equal(st.total[0], 10); assert.equal(st.turned.i, 9, 'le 7 est retourné à la place'); assert.ok(st.hands[0].some(c => c.i === 40));
    });
    await t('les 8 derniers plis : fournir et monter, sinon couper ; le dernier pli 10 ; les brisques 10 chacune', () => {
        const st = arranged([cd(1, 0, 0), cd(9, 0, 1), cd(7, 3, 2), cd(8, 1, 3)], 3, 'play'); st.final = true; st.trick = [{p: 1, c: cd(10, 0, 20)}];
        assert.deepEqual(BE.allowed(st, st.hands[0]).map(c => c.i), [0], 'monter avec l’As');
        st.trick = [{p: 1, c: cd(10, 2, 21)}]; assert.deepEqual(BE.allowed(st, st.hands[0]).map(c => c.i), [2], 'couper');
        st.final = false; assert.equal(BE.allowed(st, st.hands[0]).length, 4, 'avant la fin du talon : on joue ce qu’on veut');
        const e = arranged([cd(1, 0, 0)], 3, 'play'); Object.assign(e, {final: true, talon: [], turned: null, trick: [], won: [[], []], hands: [[cd(1, 0, 0)], [cd(10, 0, 1)]], turn: 0, leader: 0});
        assert.ok(C.play(e, {t: 'play', c: 0}).ok); assert.ok(C.play(e, {t: 'play', c: 1}).ok);
        assert.equal(e.phase, 'end'); assert.deepEqual(e.sc, [30, 0], '10 (dernier pli) + 2 brisques'); assert.deepEqual(e.detail.brisques, [20, 0]);
    });
    await t('parties entières, ordinateurs seuls, 3 niveaux, en 500 et 1000 points : toujours un coup permis, aucune carte perdue', () => {
        for (const lvl of ['facile', 'moyen', 'difficile']) for (const target of [500, 1000]) { const st = playOut(C.create('besigue', {seed: lvl + target, levels: [lvl, lvl], opts: {target}})); assert.ok(Math.max(...st.total) >= target); }
    });
    await t('le niveau difficile gagne nettement plus souvent que le facile', () => {
        let w = 0; for (let k = 0; k < 16; k++) { const lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile'], st = playOut(C.create('besigue', {seed: 'lv' + k, levels: lv, opts: {target: 500}})); if (lv[st.winner] === 'difficile') w++; }
        assert.ok(w >= 12, `${w} / 16`);
    });

    console.log('Traductions');
    await t('chaque texte des nouveaux fichiers, chaque nom, présentation et règle a sa traduction dans les 7 langues', () => {
        const XI = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const files = ['app-jeu-plateau5.js', 'app-jeu-plateau5-renard.js', 'app-jeu-plateau5-alquerque.js', 'app-jeu-plateau5-shogi.js', 'app-jeu-cartes-regles5.js', 'app-jeu-cartes5.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = XI.loadDict(l), miss = new Set();
            for (const f of files) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]), after = src.slice(rx.lastIndex, rx.lastIndex + 200), arg = /^\s*,\s*\{[^{}]*\}/.exec(after), cx = arg && /ctx:\s*'(\w+)'/.exec(arg[0]); const k = cx ? `${cx[1]}|${s}` : s; if (/\p{L}{2}/u.test(s) && dict[k] == null && dict[s] == null) miss.add(`${path.basename(f)} ${k}`); }
                const rx2 = /\b(short|desc|rulesHint|namePh|label|title|eyebrow|boardLabel|name): '((?:[^'\\]|\\.)*)'/g;
                while ((m = rx2.exec(src))) { const s = un(m[2]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.add(s); }
            }
            const g = C.get('besigue'); [g.name, g.desc, ...g.rules].forEach(x => { if (dict[x] == null) miss.add(x); });
            assert.deepEqual([...miss], [], `${l} : ${[...miss].join(' | ')}`);
        }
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-autrefois-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux|cartes/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
    };
    const ready = keys => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && keys.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)) && window.LCNDA_CARTES?.get('besigue')?.ui;
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('p5-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('p5-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
        const page = await ctx.newPage(); hook(page, `${lang || 'fr'} ${w}px`);
        await page.goto(base);
        await page.waitForFunction(ready, KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"], [data-jf-play]');
        return page;
    };
    const setupOn = async (page, key) => {
        if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
        await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
    };
    const setupBesigue = async page => {
        await setupOn(page, 'cartes'); await page.selectOption('[data-cx-game]', 'besigue'); await page.waitForSelector('[data-jf-seg="bsTarget"]');
        if (await page.$('[data-jf-seg="speed"][data-v="rapide"]')) await page.click('[data-jf-seg="speed"][data-v="rapide"]');
    };
    const game = page => page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
    const startGame = async (page, key) => { await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(page); assert.equal(g.kind, key); return g; };
    // une condition écrite en texte devient une fonction : la règle de sécurité de l’app (CSP, sans « unsafe-eval ») refuse d’évaluer du texte à chaque essai
    const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(typeof fn === 'string' ? new Function(`return (${fn});`) : fn, arg, {timeout});
    const G = 'window.LCNDA_JEUX_FAMILLE._games()[0]';
    const rulesCheck = async (page, re, lang = 'fr') => {
        await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules');
        if (re) assert.match(await page.textContent('dialog[open]'), re);
        const href = await page.getAttribute('dialog[open] .jp4-hist a', 'href'); assert.match(href, new RegExp(`^https://${lang}\\.wikipedia\\.org/wiki/`));
        await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    };
    /** remplacer l'état d'une partie (enregistrée), puis la rouvrir */
    const inject = async (page, id, s) => {
        await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
        await page.evaluate(({id, s}) => { const l = JSON.parse(localStorage.getItem('lcnda-jeux-famille-v1')); const g = l.find(x => x.id === id); g.s = s; g.hist = []; g.last = null; localStorage.setItem('lcnda-jeux-famille-v1', JSON.stringify(l)); }, {id, s});
        await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('[data-jf-play] .jp-bar');
    };
    /** jouer les coups conseillés du bésigue à la souris (n coups humains au plus ; à deux, montrer les cartes d'abord) */
    async function besigueHints(page, max, seen = {}) {
        let n = 0;
        for (let k = 0; k < max * 40 && n < max; k++) {
            const g = await game(page), s = g.st; if (s.phase === 'end' || s.over) break;
            if (await page.$('[data-cx-act="look"]')) { await page.click('[data-cx-act="look"]'); seen.look = (seen.look || 0) + 1; await page.waitForTimeout(40); continue; }
            const mine = g.humans[s.turn] && /À toi|À .+ de jouer|⛔/.test(await page.$eval('.goose-status', e => e.textContent));
            if (!mine) { await page.waitForTimeout(60); continue; }
            const a = await page.evaluate(() => window.LCNDA_CARTES.hint(window.LCNDA_JEUX_FAMILLE._games()[0].st));
            seen[a.t] = (seen[a.t] || 0) + 1;
            if (a.t === 'play') await page.click(`.cx-hand [data-c="${a.c}"]`);
            else if (a.t === 'meld') await page.click(`[data-cx5-meld="${a.k}"][data-s="${a.s}"]`);
            else await page.click(`[data-cx-act="${a.t}"]`);
            n++; await page.waitForTimeout(40);
        }
        return seen;
    }
    try {
        const page = await openPage();
        await t('les 3 jeux de plateau sont dans « Jeu ▾ », le bésigue dans la liste des jeux de cartes', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'xiangqi', 'cartes'].forEach(k => assert.ok(opts.includes(k), k));
            await setupBesigue(page); assert.ok((await page.$$eval('[data-cx-game] option', l => l.map(o => o.value))).includes('besigue'));
            assert.ok(await page.$('[data-jf-seg="bsTarget"][data-v="500"]')); assert.equal(await page.$$eval('.jf-player', l => l.length), 2);
        });
        await t('🦊 renard contre l’ordinateur : une poule monte, le renard répond ; ↶ ; reprise après rechargement ; règles + ↗ Wikipédia', async () => {
            await setupOn(page, 'renard');
            const g0 = await startGame(page, 'renard'); watch = true;
            assert.equal(await page.$$eval('.jrn-board .jrn-pt', l => l.length), 33); assert.equal(await page.$$eval('.jrn-board .is-coop', l => l.length), 9);
            assert.equal(await page.$$eval('.jrn-board .jrn-pc.is-hen', l => l.length), 13); assert.equal(await page.$$eval('.jrn-board .jrn-pc.is-fox', l => l.length), 1);
            await page.click(`.jrn-board [data-i="${F.at(4, 0)}"]`); await page.waitForSelector('.jrn-board .is-to');
            await page.click(`.jrn-board [data-i="${F.at(3, 0)}"]`);
            await until(page, `${G}.s.ply >= 2`, null, 20000);
            assert.equal((await game(page)).s.b[F.at(3, 0)], 'P');
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.ply === 0`);
            await page.click(`.jrn-board [data-i="${F.at(4, 2)}"]`); await page.click(`.jrn-board [data-i="${F.at(3, 2)}"]`); await until(page, `${G}.s.ply >= 2`, null, 20000);
            const snap = JSON.stringify((await game(page)).s.b);
            await page.reload(); await page.waitForFunction(ready, KEYS, {timeout: 30000});
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${g0.id}"]`); await page.click(`[data-jf-open="${g0.id}"]`); await page.waitForSelector('.jrn-board');
            assert.equal(JSON.stringify((await game(page)).s.b), snap, 'la même partie');
            await rulesCheck(page, /poulailler/);
            if (shots) await page.screenshot({path: path.join(shots, 'renard.png'), fullPage: true});
            watch = false;
        });
        await t('🦊 renard à deux, avec les diagonales : le renard enchaîne deux sauts (⏹ s’arrêter ici proposé en route)', async () => {
            await setupOn(page, 'renard'); await page.click('[data-jf-seg="diag"][data-v="1"]'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            const g0 = await startGame(page, 'renard'); assert.equal(g0.s.diag, true); watch = true;
            assert.ok(await page.$$eval('.jp5-lines line', l => l.length) > 60, 'les lignes en diagonale sont tracées');
            const s = F.create({diag: true}); for (let i = 0; i < F.N; i++) if (s.b[i] !== '#') s.b[i] = '';
            [[4, 2, 'R'], [3, 2, 'P'], [2, 3, 'P'], [4, 5, 'P'], [4, 6, 'P'], [3, 6, 'P'], [5, 2, 'P'], [5, 3, 'P'], [5, 4, 'P'], [6, 2, 'P'], [6, 3, 'P'], [6, 4, 'P']].forEach(([y, x, v]) => { s.b[F.at(y, x)] = v; });
            s.turn = 1; s.keys = [F.key(s)];
            await inject(page, g0.id, s);
            await page.click(`.jrn-board [data-i="${F.at(4, 2)}"]`); await page.click(`.jrn-board [data-i="${F.at(2, 2)}"]`);
            await page.waitForSelector('[data-jp5-stop]'); assert.equal(await page.$$eval('.jrn-board .is-cap', l => l.length), 1);
            await page.click(`.jrn-board [data-i="${F.at(2, 4)}"]`);
            await until(page, `${G}.s.turn === 0`);
            const g = await game(page); assert.equal(F.geese(g.s), 9); assert.equal(g.s.b[F.at(2, 4)], 'R'); assert.equal(await page.$$eval('.jrn-board .is-took', l => l.length), 2);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.turn === 1`); assert.equal(F.geese((await game(page)).s), 11);
            watch = false;
        });
        await t('⛁ alquerque contre l’ordinateur : un pas vers le milieu, il prend ou répond ; ↶ ; règles + ↗ Wikipédia', async () => {
            await setupOn(page, 'alquerque'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'difficile');
            await startGame(page, 'alquerque'); watch = true;
            assert.equal(await page.$$eval('.jaq-board .jaq-pt', l => l.length), 25); assert.equal(await page.$$eval('.jaq-board .jaq-pc', l => l.length), 24);
            assert.equal(await page.$$eval('.jp5-lines line', l => l.length), 56, '40 segments droits et 16 en diagonale');
            await page.click(`.jaq-board [data-i="${A.at(3, 2)}"]`); await page.waitForSelector('.jaq-board .is-to'); await page.click(`.jaq-board [data-i="${A.at(2, 2)}"]`);
            await until(page, `${G}.s.ply >= 2`, null, 20000);
            const g = await game(page); assert.ok(A.count(g.s, 0) === 11, 'la pièce avancée est prise');
            assert.equal(await page.$$eval('.jaq-board .is-took', l => l.length), 1);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.ply === 0`);
            await rulesCheck(page, /1283|Alphonse|Alfonso/);
            if (shots) await page.screenshot({path: path.join(shots, 'alquerque.png'), fullPage: true});
            watch = false;
        });
        await t('☗ échecs japonais à deux : idéogrammes, le fou prend le fou (sans promotion, au choix), on le pose de sa main ; ↶', async () => {
            await setupOn(page, 'shogi'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'shogi'); watch = true;
            assert.equal(await page.$$eval('.jsg-board .jsg-c', l => l.length), 81); assert.equal(await page.$$eval('.jsg-board .jsg-pc', l => l.length), 40);
            assert.match(await page.textContent('.jsg-board'), /飛/); assert.equal(await page.$$eval('.jsg-board .jsg-pc.is-top', l => l.length), 20);
            const mv = async (a, b) => { await page.click(`.jsg-board [data-i="${a}"]`); await page.waitForSelector('.jsg-board .is-to'); await page.click(`.jsg-board [data-i="${b}"]`); };
            const xa = X.at;
            await mv(xa(6, 2), xa(5, 2)); await until(page, `${G}.s.ply === 1`);
            await mv(xa(2, 6), xa(3, 6)); await until(page, `${G}.s.ply === 2`);
            await mv(xa(7, 1), xa(1, 7)); await page.waitForSelector('[data-jsg-promo="0"]');
            await page.click('[data-jsg-promo="0"]'); await until(page, `${G}.s.ply === 3`);
            let g = await game(page); assert.equal(g.s.b[xa(1, 7)], 'B'); assert.equal(g.s.h[0].B, 1);
            await mv(xa(0, 6), xa(1, 7)); await until(page, `${G}.s.ply === 4`);
            await page.click('[data-drop="B"][data-side="0"]'); await page.waitForSelector('.jsg-board .is-to');
            await page.click(`.jsg-board [data-i="${xa(4, 4)}"]`); await until(page, `${G}.s.ply === 5`);
            g = await game(page); assert.equal(g.s.b[xa(4, 4)], 'B'); assert.equal(g.s.h[0].B, 0); assert.equal(g.log.length, 5); assert.match(g.log[4].t, /\*/);
            assert.equal(await page.$$eval('.jsg-log li', l => l.length), 5);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.ply === 4`); assert.equal((await game(page)).s.h[0].B, 1);
            await rulesCheck(page, /Parachutage/);
            if (shots) await page.screenshot({path: path.join(shots, 'shogi.png'), fullPage: true});
            watch = false;
        });
        await t('☗ échecs japonais en lettres françaises contre l’ordinateur : il répond (réflexion dans un Worker)', async () => {
            await page.click('[data-jf-new]'); await setupOn(page, 'shogi'); await page.click('[data-jf-seg="glyphs"][data-v="lettres"]'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'facile');
            await startGame(page, 'shogi'); watch = true;
            const txt = await page.textContent('.jsg-board'); assert.ok(/T/.test(txt) && !/飛/.test(txt), 'lettres françaises');
            await page.click(`.jsg-board [data-i="${X.at(6, 4)}"]`); await page.click(`.jsg-board [data-i="${X.at(5, 4)}"]`);
            await until(page, `${G}.s.ply >= 2`, null, 20000);
            watch = false;
        });
        await t('💍 bésigue contre l’ordinateur (500 points) : une donne entière à la souris, annonces, ↶ ; règles + ↗ Wikipédia', async () => {
            await setupBesigue(page); await page.click('[data-jf-seg="bsTarget"][data-v="500"]');
            await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .cx5-besigue'); watch = true;
            let g = await game(page); assert.equal(g.st.k, 'besigue'); assert.equal(g.st.opts.target, 500);
            assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 8);
            await until(page, () => /À toi/.test(document.querySelector('.goose-status')?.textContent || '') || window.LCNDA_JEUX_FAMILLE._games()[0].st.turn === 1, null, 20000);
            await besigueHints(page, 1); await page.waitForTimeout(150);
            const s1 = (await game(page)).st; assert.ok(s1.played.length >= 1);
            await page.click('[data-jp-undo]'); await page.waitForTimeout(200); assert.ok((await game(page)).st.played.length < s1.played.length || (await game(page)).st.played.length === 0, '↶ Annuler');
            const seen = await besigueHints(page, 200);
            g = await game(page); assert.ok(g.st.phase === 'end' || g.st.over, `la donne se finit ${JSON.stringify(seen)}`); assert.equal(g.st.tc[0] + g.st.tc[1], 32);
            assert.match(await page.$eval('.cx-end', e => e.textContent), /Brisques/);
            await rulesCheck(page, /bésigue/i);
            if (shots) await page.screenshot({path: path.join(shots, 'besigue.png'), fullPage: true});
            console.log(`    (coups : ${JSON.stringify(seen)})`);
            watch = false;
        });
        await t('💍 bésigue à deux sur le même écran : la main reste cachée jusqu’à « 👀 Montrer », chacun son tour', async () => {
            await setupBesigue(page); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .cx5-besigue'); watch = true;
            const g = await game(page); assert.deepEqual(g.humans, [true, true]);
            await page.waitForSelector('[data-cx-act="look"]'); assert.ok(await page.$('.cx5-covered')); assert.equal(await page.$$eval('.cx-hand [data-c]', l => l.length), 0, 'les cartes cachées');
            const seen = await besigueHints(page, 6);
            const s = (await game(page)).st; assert.ok(seen.look >= 3 && s.played.length >= 4, JSON.stringify({seen, played: s.played.length, turn: s.turn, phase: s.phase, status: await page.$eval('.goose-status', e => e.textContent)}));
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('390 px, clair puis sombre : préparation et parties sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of [...KEYS, 'besigue']) {
                    await page.click('[data-jf-new]').catch(() => {}); await page.waitForTimeout(150);
                    await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                    if (k === 'besigue') await setupBesigue(page); else await setupOn(page, k);
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${theme} ${k} préparation : ${o1}px de trop`);
                    await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar'); await page.waitForTimeout(400);
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
        });
        await page.context().close();
        await t('en anglais : préparations, parties et règles n’ont presque plus de français ; le lien va sur Wikipédia en anglais', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jp2-badge, .jxq-log, .jsg-pc, .cx-log, .cxj-card, .cx-score th, .cx-seat';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of [...KEYS, 'besigue']) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                if (k === 'besigue') await setupBesigue(en); else await setupOn(en, k);
                let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player|Bésigue/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await en.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await en.waitForSelector('[data-jf-play] .jp-bar'); await en.waitForTimeout(500);
                left = (await texts()).filter(isFr).filter(s => !/Joueur \d|Bésigue/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                assert.match(await en.getAttribute('dialog[open] .jp4-hist a', 'href'), /^https:\/\/en\.wikipedia\.org\//);
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
                await en.click('[data-jf-new]'); await en.waitForSelector('select[name="variant"]');
            }
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(k => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); await kp.click('[data-jf-new]'); }
                await setupBesigue(kp); await kp.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await kp.waitForSelector('[data-jf-play] .cx5-besigue');
                await kp.waitForTimeout(400);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
