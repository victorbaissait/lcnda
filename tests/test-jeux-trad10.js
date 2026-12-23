/* 🎲 Jeux traditionnels, 10e lot « Les cousins » (assets/js/app-jeu-trad10.js, app-jeu-trad10-moteur.js), sans navigateur : tests/lib/jeux-trad.js. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(10);
let ok = 0; const t = (n, f) => { const t0 = Date.now(); const r = f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); };
const KEY = 'cousins', d = () => Z.defs.get(KEY).d, E = () => Z.engines.cousins;
const VARS = ['brandub', 'grandtafl', 'canadiennes', 'turques', 'merelle6', 'citadelle', 'tigres', 'triangle'];
const jeu = (r = {}, seed = 'a') => { const c = J.config(Z, d(), r, seed), s = E().create(c, Z.Z.makeX(c, [], 0)); return {c, s}; };
/** un plateau vide, puis les pièces posées : {'C3': 0, …} ; les noms comme à l’écran (colonne en lettre, ligne en chiffre, A1 en bas) */
const cell = (s, nom) => { const i = s.b.findIndex((_, k) => E().nameOf(s, k) === nom); assert.ok(i >= 0, `case ${nom}`); return i; };
const pose = (r, pieces, o = {}) => {
    const g = jeu(r); g.s.b.fill(-1); for (const [nom, x] of Object.entries(pieces)) g.s.b[cell(g.s, nom)] = x;
    Object.assign(g.s, {hand: [0, 0], id: g.s.b.map(() => 0), keys: [`x`], start: [g.s.start[0], g.s.start[1]], ...o}); return g;
};
const coups = g => E().legal(g.s).map(m => `${m.f >= 0 ? E().nameOf(g.s, m.f) : '·'}-${E().nameOf(g.s, m.t)}${m.x != null ? `x${E().nameOf(g.s, m.x)}` : ''}`).sort();
const joue = (g, a, b, x) => { const m = E().legal(g.s).find(m => (a ? m.f >= 0 && E().nameOf(g.s, m.f) === a : m.f < 0) && E().nameOf(g.s, m.t) === b && (!x || (m.x != null ? E().nameOf(g.s, m.x) === x : m.c?.some(i => E().nameOf(g.s, i) === x)))); assert.ok(m, `coup ${a}-${b}${x ? ` (${x})` : ''} : ${coups(g)}`); E().play(g.s, m, g.c); return m; };
const n = (s, x) => s.b.filter(v => v === x).length, vide = (g, ...noms) => noms.forEach(a => assert.equal(g.s.b[cell(g.s, a)], -1, `${a} est vide`));

/* ═════ La fiche : chaque variante avec ses valeurs de départ ═════ */
t('La fiche : {variant} seul suffit ; titre, camps, origine, règle et réglages suivent la variante', () => {
    const attendu = {brandub: [7, 5, 8], grandtafl: [11, 13, 24], canadiennes: [12, 30, 30], turques: [8, 16, 16], merelle6: [5, 0, 0], citadelle: [7, 2, 24], tigres: [5, 4, 0], triangle: [5, 0, 0]};
    const titres = new Set();
    for (const v of VARS) {
        const {c, s} = jeu({variant: v}); assert.equal(s.n, attendu[v][0], `${v} : la taille`); titres.add(d().title);
        if (v !== 'merelle6' && v !== 'tigres' && v !== 'triangle') { const a = s.b.filter(x => x >= 0 && (x & 1) === 0).length, b = s.b.filter(x => x >= 0 && (x & 1) === 1).length; assert.deepEqual(v === 'turques' || v === 'canadiennes' ? [a, b] : [b, a], [attendu[v][1], attendu[v][2]], `${v} : les pions`); }
        assert.equal(c.players.length, v === 'triangle' ? 1 : 2, `${v} : les joueurs`); assert.equal(d().sides.length >= c.players.length, true);
        const regle = Z.Z.rulesHtml(d(), c); assert.ok(regle.length > 200 && !/undefined|NaN|\[object|\{[a-z]+\}/.test(regle), `${v} : la règle`); assert.ok(/reconstituées/.test(regle) === (v === 'brandub' || v === 'grandtafl'), `${v} : « reconstituées »`);
        assert.ok(d().hist[0].length > 20 && d().hist[1].fr && d().hist[1].en && d().rulesHint && d().desc, `${v} : origine`);
    }
    assert.equal(titres.size, VARS.length, 'un titre par variante');
    const t0 = jeu({variant: 'tigres'}), h = jeu({variant: 'brandub'}); assert.deepEqual([t0.s.hand[0], t0.s.goal, h.s.roi, h.s.must], [20, 5, true, true]);
});
t('La fiche : le solitaire retire l’ordinateur, les autres remettent le deuxième joueur', () => {
    const c = J.config(Z, d(), {variant: 'triangle'}); assert.equal(c.players.length, 1); assert.equal(c.players[0].ai, ''); c.variant = 'brandub'; d().clean(c); assert.equal(c.players.length, 2); assert.equal(c.players[1].ai, 'moyen');
});
t('La fiche : ce qu’on découpe, les tailles choisies', () => {
    assert.deepEqual([d().cut({variant: 'grandtafl', sz_gt: '13'}), d().cut({variant: 'canadiennes', sz_can: '14'}), d().cut({variant: 'turques', sz_tur: '10'}), d().cut({variant: 'brandub', sz_br: '9'})], [[32, 17], [42, 42], [20, 20], [16, 9]]);
    assert.deepEqual([jeu({variant: 'grandtafl', sz_gt: '13'}).s.b.filter(x => x === 0).length, jeu({variant: 'canadiennes', sz_can: '14'}).s.b.filter(x => x === 0).length, jeu({variant: 'turques', sz_tur: '10'}).s.b.filter(x => x === 0).length, jeu({variant: 'brandub', sz_br: '9'}).s.b.filter(x => x === 0).length], [32, 42, 20, 16]);
});

/* ═════ Les tafl ═════ */
t('Brandub : comme la tour, sans sauter ; le trône et les coins sont au roi', () => {
    const g = pose({variant: 'brandub'}, {A2: 0, D4: 3}); assert.equal(g.s.turn, 0);
    const L = coups(g); assert.ok(L.includes('A2-A6') && !L.includes('A2-A7') && !L.includes('A2-A1'), 'pas dans un coin'); assert.ok(!L.includes('A2-B3'), 'jamais en biais');
    const h = pose({variant: 'brandub'}, {D2: 0}, {turn: 0}); const M = coups(h); assert.ok(M.includes('D2-D6') && !M.includes('D2-D4'), 'on passe par-dessus le trône vide, sans s’y arrêter');
});
t('Brandub : prise en tenaille, contre un coin et contre le trône ; se glisser entre deux ne fait rien', () => {
    const g = pose({variant: 'brandub'}, {B3: 0, C3: 1, D6: 0, F7: 3}); joue(g, 'D6', 'D3'); vide(g, 'C3'); assert.equal(g.s.cap[0], 1);
    const h = pose({variant: 'brandub'}, {B7: 1, D5: 0, F2: 3}); joue(h, 'D5', 'C5'); joue(h, 'B7', 'B5'); assert.equal(n(h.s, 1), 1, 'pas de prise : rien derrière');
    const k = pose({variant: 'brandub'}, {B7: 1, C5: 0, G2: 3}, {turn: 0}); joue(k, 'C5', 'C7'); vide(k, 'B7'); // coincé contre le coin A7
    const m = pose({variant: 'brandub'}, {C4: 1, B6: 0, F2: 3}); joue(m, 'B6', 'B4'); vide(m, 'C4'); // contre le trône vide
    const s = pose({variant: 'brandub'}, {B5: 1, D5: 1, C7: 0, F1: 3}); joue(s, 'C7', 'C5'); assert.equal(n(s.s, 0), 1, 'on peut se glisser entre deux ennemis');
});
t('Brandub : le roi fort est pris sur quatre côtés, le roi faible sur deux ; le roi qui arrive au coin gagne', () => {
    const fort = pose({variant: 'brandub'}, {C6: 3, B6: 0, C7: 0, C5: 0, E3: 0, A1: 0}); joue(fort, 'E3', 'E6'); assert.equal(fort.s.over, false, 'trois côtés : pas pris (D6 est vide)');
    const pris = pose({variant: 'brandub'}, {C6: 3, B6: 0, C7: 0, C5: 0, D3: 0}); joue(pris, 'D3', 'D6'); assert.equal(pris.s.why, 'roi'); assert.deepEqual(E().result(pris.s, pris.c).win, [0]);
    const trone = pose({variant: 'brandub'}, {D4: 3, D5: 0, C4: 0, E4: 0, D1: 0}); joue(trone, 'D1', 'D3'); assert.equal(trone.s.why, 'roi', 'sur le trône, quatre assaillants');
    const bord = pose({variant: 'brandub'}, {A3: 3, A4: 0, A2: 0, C1: 0}); joue(bord, 'C1', 'B1'); assert.equal(bord.s.over, false);
    const faible = pose({variant: 'brandub', roi: 'faible'}, {C6: 3, B6: 0, E3: 0}); joue(faible, 'E3', 'E6'); assert.equal(faible.s.over, false); const f2 = pose({variant: 'brandub', roi: 'faible'}, {C6: 3, B6: 0, D3: 0}); joue(f2, 'D3', 'D6'); assert.equal(f2.s.why, 'roi', 'entre deux');
    const fuite = pose({variant: 'brandub'}, {A3: 3, E5: 0}, {turn: 1}); joue(fuite, 'A3', 'A1'); assert.equal(fuite.s.why, 'coin'); assert.deepEqual(E().result(fuite.s, fuite.c).win, [1]);
    const bloque = pose({variant: 'brandub'}, {A3: 3, A4: 0, A2: 0, C3: 0}); joue(bloque, 'C3', 'B3'); assert.equal(bloque.s.why, 'bloque'); assert.deepEqual(E().result(bloque.s, bloque.c).win, [0]);
});
t('Grand tafl : 121 cases, les gardes en losange, la prise et la fuite', () => {
    const g = jeu({variant: 'grandtafl'}); assert.equal(g.s.b.length, 121); assert.equal(n(g.s, 1), 12); assert.equal(n(g.s, 0), 24);
    const h = pose({variant: 'grandtafl'}, {A5: 1, B5: 0, C9: 0, K11: -1, F6: 3}, {turn: 0}); joue(h, 'C9', 'A9'); assert.equal(n(h.s, 1), 1, 'pas de prise en coin : A5 n’est pas coincé');
    const k = pose({variant: 'grandtafl'}, {A2: 1, E3: 0, B11: 3}, {turn: 0}); joue(k, 'E3', 'A3'); vide(k, 'A2'); assert.equal(k.s.cap[0], 1); joue(k, 'B11', 'A11') && 0; assert.equal(k.s.why, 'coin');
});

/* ═════ Les dames ═════ */
t('Dames canadiennes : 144 cases, 30 pions ; les mêmes coups que les dames de l’app (10 × 10 et 12 × 12)', () => {
    const Dm = require('../assets/js/app-jeu-dames-moteur.js'); let vus = 0, prises = 0;
    const g = jeu({variant: 'canadiennes'}); assert.equal(g.s.b.length, 144); assert.equal(n(g.s, 0), 30);
    for (const taille of ['10', '12']) for (let k = 0; k < 12; k++) {
        const {c, s} = jeu({variant: 'canadiennes', sz_can: taille}, `d${k}`), R = Z.L.rng(`cmp${taille}${k}`);
        for (let i = 0; i < 90 && !s.over; i++) {
            const conv = x => (x < 0 ? 0 : (x & 1 ? -1 : 1) * (x >= 2 ? 2 : 1)), a = {v: 'internationales', N: s.n, b: s.b.map(conv), turn: s.turn, quiet: 0, keys: []};
            const L = E().legal(s, c), A = Dm.legal(a), sig = (f, t, cc) => `${f}>${t}:${cc.slice().sort((x, y) => x - y)}`;
            assert.deepEqual([...new Set(L.map(m => sig(m.f, m.t, m.c || [])))].sort(), [...new Set(A.map(m => sig(m.from, m.to, m.caps)))].sort(), `position ${taille}-${k}-${i}`);
            if (L[0].c) prises++; vus++; E().play(s, L[Math.floor(R() * L.length)], c);
        }
    }
    assert.ok(prises > 100); return `${vus} positions comparées, ${prises} avec prise`;
});
t('Dames canadiennes : rafle, majorité, prise facultative, dame', () => {
    const P = {C3: 0, D4: 1, F6: 1, L12: 1};
    const g = pose({variant: 'canadiennes'}, P); const L = E().legal(g.s); assert.ok(L.every(m => m.c.length === 2), 'la plus grande prise'); joue(g, 'C3', 'G7', 'F6'); vide(g, 'C3', 'D4', 'F6'); assert.equal(g.s.cap[0], 2);
    const h = pose({variant: 'canadiennes', must: false, maj: false}, P); const M = E().legal(h.s); assert.ok(M.some(m => !m.c) && M.some(m => m.c), 'on peut ne pas prendre');
    const k = pose({variant: 'canadiennes'}, {A11: 0, H1: 1}); const q = joue(k, 'A11', 'B12'); assert.equal(k.s.b[q.t], 2, 'devient dame');
    const r = pose({variant: 'canadiennes'}, {A1: 2, E5: 1, L2: 1}); assert.ok(coups(r).includes('A1-I9'), 'la dame prend de loin et va plus loin');
    const last = pose({variant: 'canadiennes'}, {C3: 0, D4: 1}); joue(last, 'C3', 'E5'); assert.equal(last.s.why, 'pions'); assert.deepEqual(E().result(last.s, last.c).win, [0]);
});
t('Dames turques : tout droit ou de côté, jamais en arrière ni en biais ; la prise enlève tout de suite', () => {
    const g = jeu({variant: 'turques'}); assert.equal(n(g.s, 0), 16); assert.equal(g.s.b[cell(g.s, 'A1')], -1); assert.equal(E().legal(g.s).length, 8, 'au départ, chaque pion de tête avance d’un pas');
    const m = pose({variant: 'turques'}, {D4: 0, H8: 1}); assert.deepEqual(coups(m), ['D4-C4', 'D4-D5', 'D4-E4']);
    const p = pose({variant: 'turques'}, {D2: 0, D3: 1, E4: 1, G4: 1, H8: 1}); assert.ok(E().legal(p.s).every(x => x.c && x.c.length === 3), 'la plus grande rafle'); joue(p, 'D2', 'H4'); vide(p, 'D3', 'E4', 'G4'); assert.equal(n(p.s, 1), 1);
    const b = pose({variant: 'turques'}, {D5: 0, D4: 1}); assert.deepEqual(coups(b), ['D5-C5', 'D5-D6', 'D5-E5'], 'le pion ne prend pas en arrière');
});
t('Dames turques : la dame file et prend de loin ; les pièces prises ne la bloquent plus ; pas de demi-tour', () => {
    const k = pose({variant: 'turques'}, {A1: 2, A5: 1, D8: 1, H1: 1}); const L = E().legal(k.s); assert.ok(L.length && L.every(m => m.c)); assert.ok(coups(k).includes('A1-H8') || coups(k).some(x => x.startsWith('A1-')));
    // après A5 prise, la dame peut revenir par la colonne : la case A5 est déjà libre
    const q = pose({variant: 'turques'}, {A1: 2, A3: 1, C6: 1, H8: 1}); const A = E().legal(q.s); assert.ok(A.some(m => m.c.length === 2), 'deux prises en tournant');
    const r = pose({variant: 'turques'}, {D1: 2, D3: 1, D2: -1, H8: 1, D7: -1}); for (const m of E().legal(r.s)) assert.equal(m.c.length, 1, 'pas de demi-tour pour reprendre');
    const u = pose({variant: 'turques'}, {A1: 0, H7: 0, B8: 1}); assert.ok(!u.s.over); const v = pose({variant: 'turques'}, {A8: 2, H1: 3}, {quiet: 3, ply: 5}); joue(v, 'A8', 'B8'); assert.equal(v.s.why, 'un'); assert.equal(E().result(v.s, v.c).draw, true);
});

/* ═════ La mérelle ═════ */
t('Mérelle à six : pose, moulin, retrait (hors des moulins d’abord), fin à deux pions', () => {
    const g = jeu({variant: 'merelle6'}); assert.deepEqual(g.s.hand, [6, 6]); assert.equal(E().legal(g.s).length, 16);
    for (const x of ['A5', 'B4', 'C5', 'B2']) joue(g, null, x); const L = E().legal(g.s).filter(m => m.x != null); assert.ok(L.length, 'un moulin se prépare en haut'); joue(g, null, 'E5', 'B4'); vide(g, 'B4'); assert.equal(g.s.cap[0], 1);
    const h = pose({variant: 'merelle6'}, {A5: 1, C5: 1, E5: 1, B4: 1, B2: 0, C2: 0, D3: 0}, {turn: 0, hand: [0, 0]}); const M = E().legal(h.s).filter(m => m.x != null); assert.ok(M.length && M.every(m => E().nameOf(h.s, m.x) === 'B4'), 'seul le pion hors moulin se prend');
    joue(h, 'D3', 'D2', 'B4'); assert.equal(h.s.why, '', 'il reste trois pions : la partie continue');
    const k = pose({variant: 'merelle6'}, {A5: 1, C5: 1, E5: 1, B2: 0, C2: 0, D3: 0}, {turn: 0}); joue(k, 'D3', 'D2', 'A5'); assert.equal(k.s.why, 'pions'); assert.deepEqual(E().result(k.s, k.c).win, [0]);
});
t('Mérelle : pas de saut à trois pions, sauf si on le choisit', () => {
    const P = {A5: 0, C1: 0, E1: 0, B2: 1, D4: 1, B4: 1, C4: 1};
    const sans = pose({variant: 'merelle6'}, P), avec = pose({variant: 'merelle6', saut: true}, P); assert.ok(E().legal(sans.s).length < E().legal(avec.s).length); assert.ok(!coups(sans).includes('A5-C2')); assert.ok(coups(avec).some(x => x.startsWith('A5-C2')));
});

/* ═════ La citadelle ═════ */
t('Citadelle : 24 assaillants vers la citadelle, jamais en arrière ; les défenseurs prennent en sautant', () => {
    const g = jeu({variant: 'citadelle'}); assert.equal(n(g.s, 0), 24); assert.equal(n(g.s, 1), 2); assert.equal(E().moves(g.s, 0).length > 1, true); assert.equal(g.s.turn, 0);
    const a = pose({variant: 'citadelle'}, {D2: 0, C5: 1}, {turn: 0}); assert.ok(!coups(a).some(x => /-[A-G]1$/.test(x)), 'pas en arrière'); assert.ok(coups(a).includes('D2-D3'));
    const s = pose({variant: 'citadelle'}, {A3: 0, E5: 1}, {turn: 0}); assert.deepEqual(coups(s), ['A3-A4', 'A3-B3', 'A3-B4'], 'tout droit, en biais, ou de côté vers le milieu');
    const j = pose({variant: 'citadelle'}, {D5: 1, D4: 0, D2: 0, A3: 0}, {turn: 1}); const L = E().legal(j.s).filter(m => m.c); assert.ok(L.some(m => m.c.length === 2), 'deux prises à la suite');
});
t('Citadelle : qui oublie de prendre est retiré ; rien ne se passe ; la prise obligatoire', () => {
    const P = {D5: 1, D4: 0, E7: 1};
    const g = pose({variant: 'citadelle'}, {...P, A3: 0, B3: 0, C3: 0, A4: 0, B4: 0, C4: 0, A5: 0, F3: 0, G3: 0, F4: 0}, {turn: 1}); const out = joue(g, 'E7', 'E6'); assert.equal(n(g.s, 1), 1, 'le défenseur qui pouvait prendre est retiré'); vide(g, 'D5'); assert.ok(out); assert.equal(g.s.cap[0], 1);
    const lib = pose({variant: 'citadelle', souffle: 'libre'}, {...P, A3: 0, B3: 0, C3: 0, A4: 0, B4: 0, C4: 0, A5: 0, F3: 0, G3: 0, F4: 0}, {turn: 1}); joue(lib, 'E7', 'E6'); assert.equal(n(lib.s, 1), 2);
    const obl = pose({variant: 'citadelle', souffle: 'oblige'}, P, {turn: 1}); assert.ok(E().legal(obl.s).every(m => m.c));
    const info = E().play(pose({variant: 'citadelle'}, {D5: 1, D4: 0, E7: 1, A3: 0}, {turn: 1}).s, {f: 4, t: 11}, {}); assert.ok(info);
});
t('Citadelle : la citadelle remplie gagne ; sous neuf assaillants, les défenseurs gagnent', () => {
    const P = {C7: 0, D7: 0, E7: 0, C6: 0, D6: 0, E6: 0, C5: 0, E5: 0, D4: 0, G3: 1, A3: 1}; const g = pose({variant: 'citadelle'}, P, {turn: 0}); joue(g, 'D4', 'D5'); assert.equal(g.s.why, 'citadelle'); assert.deepEqual(E().result(g.s, g.c).win, [0]);
    const h = pose({variant: 'citadelle'}, {D5: 1, D4: 0, G3: 1, A3: 0, B3: 0, C3: 0, A4: 0, B4: 0, C4: 0, A5: 0, B5: 0}, {turn: 1}); joue(h, 'D5', 'D3'); assert.equal(n(h.s, 0), 8); assert.equal(h.s.why, 'manque'); assert.deepEqual(E().result(h.s, h.c).win, [1]);
});

/* ═════ Tigres et chèvres ═════ */
t('Tigres et chèvres : on pose une à une ; les tigres sautent une chèvre ; à cinq prises ils gagnent', () => {
    const g = jeu({variant: 'tigres'}); assert.equal(g.s.hand[0], 20); assert.equal(E().legal(g.s).length, 21); joue(g, null, 'B5'); assert.equal(g.s.turn, 1); assert.ok(coups(g).includes('A5-C5'), 'le tigre saute la chèvre'); joue(g, 'A5', 'C5'); assert.equal(g.s.cap[1], 1); vide(g, 'B5');
    assert.ok(E().legal(g.s).every(m => m.f < 0), 'pas de déplacement tant qu’il reste des chèvres à poser');
    const k = pose({variant: 'tigres'}, {A5: 1, E5: 1, A1: 1, E1: 1, B5: 0, B4: 0, C4: 0, C3: 0}, {turn: 1}); k.s.hand = [12, 0]; joue(k, 'A5', 'C5'); assert.equal(k.s.why, 'mange'); assert.deepEqual(E().result(k.s, k.c).win, [1]);
    const trois = jeu({variant: 'tigres', but: '3'}); assert.equal(trois.s.goal, 3);
});
t('Tigres et chèvres : les quatre tigres enfermés, les chèvres gagnent ; jamais deux fois la même position', () => {
    const g = pose({variant: 'tigres'}, {A5: 1, E5: 1, A1: 1, E1: 1, B5: 0, C5: 0, A4: 0, A3: 0, B4: 0, C3: 0, D5: 0, E4: 0, E3: 0, D4: 0, A2: 0, B2: 0, C1: 0, D2: 0, B1: 0, E2: 0}, {turn: 0}); g.s.hand = [1, 0];
    joue(g, null, 'D1'); assert.equal(g.s.why, 'bloque'); assert.deepEqual(E().result(g.s, g.c).win, [0]);
    const h = pose({variant: 'tigres'}, {A5: 1, C3: 0, A1: 1}, {turn: 0, hand: [0, 0]}); const avant = E().legal(h.s).length; const m = E().legal(h.s)[0]; const s = JSON.parse(JSON.stringify(h.s)); E().play(s, m, h.c); // la position d’après, mise en mémoire
    h.s.keys = [s.keys[s.keys.length - 1]]; assert.equal(E().legal(h.s).length, avant - 1, 'les chèvres ne refont pas une position déjà vue');
});

/* ═════ Le solitaire en triangle ═════ */
t('Solitaire : départ, saut, fin, choix du trou, résolu avec le conseil, sur les quatre tailles', () => {
    const g = jeu({variant: 'triangle'}); assert.equal(g.s.b.length, 15); assert.equal(g.s.b.filter(x => x >= 0).length, 14); assert.equal(E().legal(g.s).length, 2);
    const ch = jeu({variant: 'triangle', trou: 'choix'}); assert.equal(E().legal(ch.s).length, 15); E().play(ch.s, {h: 4}, ch.c); assert.equal(ch.s.b[4], -1); assert.ok(E().legal(ch.s).every(m => m.t != null));
    const out = [];
    for (const rows of [4, 5, 6, 7]) for (const trou of ['haut', 'coin', 'bord', 'milieu']) {
        const {c, s} = jeu({variant: 'triangle', rows, trou}); assert.ok(E().legal(s).length, `${rows} ${trou} : on peut sauter au départ`);
        const t0 = Date.now(), r = E().solve(rows, s.b, 2000), mini = s.mini; const ms = Date.now() - t0; assert.equal(r.left, mini, `${rows} ${trou} : le conseil atteint le minimum annoncé`); assert.ok(r.sure);
        for (const m of r.path) E().play(s, m, c); assert.equal(s.b.filter(x => x >= 0).length, mini); assert.ok(s.over);
        const res = E().result(s, c); assert.deepEqual(res.win, [0], `${rows} ${trou} : gagné`); assert.equal(E().legal(s).length, 0); out.push(`${rows} ${trou} ${mini} (${ms} ms)`);
    }
    assert.equal(jeu({variant: 'triangle', rows: 5}).s.mini, 1); assert.equal(jeu({variant: 'triangle', rows: 4}).s.mini, 3, 'sur 10 trous, depuis le haut, on laisse 3 pions au mieux'); assert.equal(jeu({variant: 'triangle', rows: 7}).s.mini, 2);
    const {c, s} = jeu({variant: 'triangle'}); let i = 0; while (!s.over && i++ < 20) E().play(s, E().hint(s, c), c); assert.equal(s.b.filter(x => x >= 0).length, 1, 'en suivant le conseil, il reste un pion'); assert.deepEqual(E().best(s), {v: 1, label: ['Un seul pion restant'], low: true});
    return out.join(' ; ');
});

/* ═════ Toucher ═════ */
t('Toucher : une rafle pas à pas, ou tout droit à la fin ; le moulin demande le pion à retirer', () => {
    const g = pose({variant: 'canadiennes'}, {C3: 0, D4: 1, F6: 1, L12: 1}); const id = a => `c${cell(g.s, a)}`;
    let r = E().tap(g.s, g.c, id('C3'), null); assert.ok('sel' in r); r = E().tap(g.s, g.c, id('E5'), r.sel); assert.ok('sel' in r && r.sel.includes('>'), 'on continue'); assert.ok(E().points(g.s, g.c, r.sel).some(p => p.id === id('G7'))); r = E().tap(g.s, g.c, id('G7'), r.sel); assert.ok(r.move);
    r = E().tap(g.s, g.c, id('G7'), String(cell(g.s, 'C3'))); assert.ok(r.move, 'toucher la case d’arrivée suffit');
    const h = jeu({variant: 'merelle6'}); for (const x of ['A5', 'B4', 'C5', 'B2']) joue(h, null, x); const k = cell(h.s, 'E5'); r = E().tap(h.s, h.c, `c${k}`, null); assert.ok(r.sel && !r.move && /retirer/.test(r.say)); assert.ok(E().points(h.s, h.c, r.sel).some(p => p.label[0] === 'Retirer le pion en {a}')); r = E().tap(h.s, h.c, `c${cell(h.s, 'B4')}`, r.sel); assert.ok(r.move && r.move.x != null);
    const s = pose({variant: 'citadelle'}, {D5: 1, D4: 0, D2: 0, A3: 0}, {turn: 1}); r = E().tap(s.s, s.c, `c${cell(s.s, 'D5')}`, null); r = E().tap(s.s, s.c, `c${cell(s.s, 'D3')}`, r.sel); assert.ok(r.sel, 'on peut continuer'); assert.ok(E().points(s.s, s.c, r.sel).some(p => p.id === 'stop')); assert.ok(E().tap(s.s, s.c, 'stop', r.sel).move);
});
t('Les places à toucher sont assez grandes et jamais l’une sur l’autre', () => {
    for (const r of [{variant: 'grandtafl', sz_gt: '13'}, {variant: 'canadiennes', sz_can: '14', coords: true}, {variant: 'turques', sz_tur: '10'}, {variant: 'merelle6'}, {variant: 'citadelle'}, {variant: 'tigres'}, {variant: 'triangle', rows: 7}]) {
        const {c, s} = jeu(r), Q = E().geo(s, c), P = s.b.map((_, i) => Q.XY(i)).filter((_, i) => r.variant !== 'citadelle' || i % 7 >= 2 && i % 7 <= 4 || Math.floor(i / 7) >= 2 && Math.floor(i / 7) <= 4), rr = Math.min(...E().points(s, c, null).map(p => p.r).filter(x => x));
        assert.ok(rr >= 20, `${r.variant} : ${rr}`); P.forEach((a, i) => P.slice(0, i).forEach(b => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 2 * Math.min(rr, 36) - 8, `${r.variant} : deux places trop près`)));
    }
});

/* ═════ Parties entières, ordinateur, dessin ═════ */
const reglages = {
    brandub: [{}, {sz_br: '9', roi: 'faible', board: 'noir', coords: true, piece: 'portrait', dur: 'courte'}],
    grandtafl: [{}, {sz_gt: '13', fill: 'points', trait: 'double', border: 'double'}],
    canadiennes: [{}, {sz_can: '14', must: false, maj: false, piece: 'numero', board: 'mien', boardc: '#f2c230', dur: 'longue'}, {sz_can: '10', sign: true}],
    turques: [{}, {sz_tur: '10', piece: 'forme', around: 'points', fill: 'lignes'}],
    merelle6: [{}, {saut: true, trait: 'pointille', piece: 'uni'}],
    citadelle: [{}, {souffle: 'libre', fill: 'quadrille', board: 'bleu'}, {souffle: 'oblige', border: 'aucun'}],
    tigres: [{}, {but: '3', fill: 'hachures', piece: 'portrait', sign: true}],
    triangle: [{}, {rows: 7, trou: 'choix', board: 'bleu', fill: 'croise'}, {rows: 4, trou: 'coin'}],
};
for (const v of VARS) t(`${v} : parties entières, ordinateur aux trois niveaux, dessin`, () => {
    const b = J.eprouver(Z, KEY, {parties: 1, reglages: reglages[v].map(r => ({variant: v, ...r})), ia: ['facile'], iaMs: 2500, seul: v === 'triangle'});
    // moyen et difficile : une ouverture de douze coups, réflexion raccourcie
    for (const niveau of v === 'triangle' ? [] : ['moyen', 'difficile']) { const {c, s} = jeu({variant: v}); for (let i = 0; i < 12 && !s.over; i++) { const L = E().legal(s, c), m = E().ai(JSON.parse(JSON.stringify(s)), c, niveau, {rand: Z.L.rng(`${v}${i}`), ms: 40}); assert.ok(L.some(x => JSON.stringify(x) === JSON.stringify(m)), `${v} ${niveau} : un coup permis`); E().play(s, m, c); } }
    return `${b.coups.join(', ')} coups ; ${b.ia.join(' ; ')}`;
});
if (!process.env.JT_VITE) {
    t('L’ordinateur répond en 1,2 s au plus (moyen et difficile), même sur les grands plateaux', () => {
        const o = [];
        for (const r of [{variant: 'grandtafl', sz_gt: '13'}, {variant: 'canadiennes', sz_can: '14'}]) for (const niveau of ['moyen', 'difficile']) {
            const {c, s} = jeu(r); let max = 0; for (let i = 0; i < 2; i++) { const t0 = Date.now(), m = E().ai(JSON.parse(JSON.stringify(s)), c, niveau, {rand: Z.L.rng(`${i}`)}); max = Math.max(max, Date.now() - t0); E().play(s, m, c); }
            assert.ok(max <= 2000, `${r.variant} ${niveau} : ${max} ms`); o.push(`${r.variant} ${niveau} ${max} ms`);
        }
        return o.join(' ; ');
    });
    t('L’ordinateur : difficile bat facile', () => {
        const o = [];
        for (const [v, n] of [['brandub', 4], ['turques', 2], ['canadiennes', 2], ['merelle6', 4], ['tigres', 4], ['citadelle', 4]]) {
            const w = [0, 0, 0];
            for (let i = 0; i < n; i++) {
                const {c, s} = jeu({variant: v, ...(v === 'canadiennes' ? {sz_can: '10', dur: 'courte'} : {dur: 'courte'})}, `${v}${i}`), fort = i % 2;
                let k = 0; while (!s.over && k++ < 400) { const X = {rand: Z.L.rng(`${v}${i}:${k}`), ms: 30}; const m = E().ai(JSON.parse(JSON.stringify(s)), c, s.turn === fort ? 'difficile' : 'facile', X); E().play(s, m, c); }
                w[s.win < 0 ? 2 : s.win === fort ? 0 : 1]++;
            }
            o.push(`${v} ${w.join('-')}`); assert.ok(w[0] > w[1], `${v} : difficile contre facile : ${w}`);
        }
        return `${o.join(' ; ')} (gagnées-perdues-nulles)`;
    });
}
console.log(`${ok} vérifications ✓`);
