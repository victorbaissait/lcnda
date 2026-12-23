/* 🎲 Jeux traditionnels, 4e lot : les jeux d'adresse (assets/js/app-jeu-trad4.js, app-jeu-trad4-moteur.js), sans navigateur : tests/lib/jeux-trad.js.
 * 🥢 les jonchets, 🎳 le quillier, 🐸 le jeu du tonneau, 🎯 la cible des ancêtres : parties entières, règles écrites à la main, mêmes lancers
 * pour une même visée, les gestes du doigt (avec un petit écran inventé), et l'ordinateur difficile qui bat le facile. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(4), {jonchets: JO, quillier: QU, tonneau: TO, cible: CI} = Z.engines, P = Z.w.LCNDA_JEUX_PLATEAU;
let ok = 0; const suite = [], t = (n, f) => suite.push([n, f]);
const cl = x => JSON.parse(JSON.stringify(x)), D = k => Z.defs.get(k).d, conf = (k, r = {}, seed = 'a') => J.config(Z, D(k), r, seed), X = (c, people = [], i = 0) => Z.Z.makeX(c, people, i);
/** des ancêtres numérotés dans l'arbre (le cadre les donne ainsi à pick) ; il en manque un sur sept */
const arbre = (n = 255) => J.gens(n).map((x, i) => ({...x, sosa: i + 1})).filter(x => x.sosa > 1 && x.sosa % 7);
const pick0 = D('cible').pick; D('cible').pick = (l, c, r) => pick0(l.some(x => x.sosa) ? l : l.map((x, i) => ({...x, sosa: i + 1})).filter(x => x.sosa > 1 && x.sosa % 7), c, r);
const debut = (k, r = {}, seed = 'a', people) => { const c = conf(k, r, seed), d = D(k), l = people || (d.pick ? d.pick(J.gens(d.people(c)), c, Z.L.rng(seed)) : []), s = d.engine().create(c, X(c, l)); return {c, s, l, E: d.engine(), n: 0}; };
const joue = (p, m) => { const i = p.E.play(p.s, cl(m), p.c, X(p.c, p.l, ++p.n)); J.phrase(i.say, 'phrase'); return i; };
/** un moment avec « les animations permises » : les traits et le viseur bougent */
const animes = f => { P.calm = () => false; try { return f(); } finally { P.calm = () => true; } };
const bilan = b => `${b.coups.length} parties (${Math.min(...b.coups)} à ${Math.max(...b.coups)} coups) ; ${b.ia.join(' ; ')}`;

/* ═════ Les parties entières ═════ */
t('🥢 Jonchets : parties entières, ordinateur, dessin', () => bilan(J.eprouver(Z, 'jonchets', {parties: 1, reglages: [{joueurs: 2}, {n: 12, suite: '1', joueurs: 3}, {n: 48, suite: '3', paint: 'branche', txt: 'deux', above: true, joueurs: 2}, {n: 14, rule: 'tirer', soft: '0', paint: 'raye', board: 'mien', boardc: '#7c3aed', joueurs: 2}, {n: 12, rule: 'tirer', soft: '2', form: 'tetes', board: 'bleu', fill: 'ondes', out: 'disparait'}, {n: 12, paint: 'mes', board: 'noir', fill: 'damier', txt: 'noms', omb: 0}]})));
t('🎳 Quillier : parties entières, ordinateur, dessin', () => bilan(J.eprouver(Z, 'quillier', {parties: 1, seul: true, reglages: [{}, {set: '8', throws: '3', rounds: '1', board: 'bleu', around: 'hachures'}, {set: '6', shape: 'trapue', ball: 1, rounds: '3', board: 'noir', faces: false}, {mode: 'exact', target: 15, joueurs: 2}, {mode: 'roi', rounds: '3', joueurs: 3, board: 'mien', boardc: '#7c3aed', fond: 'sombre'}, {teams: '2', joueurs: 4, rounds: '1', paint: 'peintes', fall: 'ralenti'}, {fall: 'direct', rounds: '1', names: false, paint: 'blanc', ombd: 'hg'}]})));
t('🐸 Tonneau : parties entières, ordinateur, dessin', () => bilan(J.eprouver(Z, 'tonneau', {parties: 1, seul: true, reglages: [{}, {holes: '13', mill: true, bridge: true, n: 12, board: 'noir', around: 'quadrille'}, {mid: 'portrait', preset: 'petits', n: 5, joueurs: 6, txt: 'deux', board: 'bleu', disc: 'noir'}, {preset: 'main', mypts: '5, 4 ; 3 et 2', how: 'doigt', board: 'mien', boardc: '#7c3aed', txt: 'noms'}, {arc: 'direct', dbl: false, n: 3, frog: '#7c3aed', disc: 'mien', discc: '#198754'}]})));
t('🎯 Cible : parties entières, ordinateur, dessin', () => bilan(J.eprouver(Z, 'cible', {parties: 1, seul: true, reglages: [{}, {shape: 'demi', gens: 5, mode: 'vise', joueurs: 3, paint: 'quarts', around: 'points', txt: 'numero'}, {shape: 'eventail', gens: 2, paint: 'metiers', around: 'ondes', txt: 'prenom', rounds: '1'}, {data: 'branche', branch: '7', gens: 3, paint: 'regions', txt: 'annee'}, {data: 'sansdate', gens: 5, paint: 'noir', rounds: '5', mv: 'fixe'}]})));

/* ═════ 🥢 Les jonchets ═════ */
/** une table écrite à la main : le bâton 0 dessous, le 1 en travers dessus, le 2 tout seul, à part */
const trois = (r = {}) => { const p = debut('jonchets', {n: 12, ...r}); p.s.L = [{k: 0, g: 0, a: [200, 300], b: [600, 300]}, {k: 1, g: 5, a: [400, 100], b: [400, 500]}, {k: 2, g: 2, a: [700, 100], b: [900, 500]}]; return p; };
t('🥢 Jonchets : un bâton dessous fait bouger les autres ; ses points, puis on rejoue', () => {
    const p = trois({joueurs: 2}); assert.equal(JO.above(p.s, 0).length, 1); assert.equal(JO.under(p.s, 1).length, 1); assert.equal(JO.above(p.s, 2).length, 0);
    let i = joue(p, {k: 0}); assert.equal(i.why, 'dessus'); assert.deepEqual(cl(i.up), [1]); assert.equal(p.s.turn, 1, 'une faute : au suivant'); assert.equal(p.s.L.length, 3, 'le bâton reste'); assert.deepEqual(cl(p.s.sc), [0, 0]);
    i = joue(p, {k: 1}); assert.equal(i.why, ''); assert.deepEqual(cl(p.s.sc), [0, 13], 'le bâton à six traits vaut 13'); assert.equal(p.s.turn, 1, 'on rejoue');
    joue(p, {k: 0}); assert.deepEqual(cl(p.s.sc), [0, 14], 'plus rien dessus : un point'); joue(p, {k: 2}); assert.ok(p.s.over); assert.equal(p.s.end, 'vide'); const r = JO.result(p.s, p.c); assert.deepEqual(cl(r.win), [1]); assert.deepEqual(cl(r.pts), [0, 17]);
    assert.deepEqual([...JO.PT], [1, 2, 3, 5, 8, 13]);
});
t('🥢 Jonchets : au suivant après un bâton, ou après trois de suite', () => {
    let p = trois({joueurs: 2, suite: '1'}); joue(p, {k: 2}); assert.equal(p.s.turn, 1); joue(p, {k: 1}); assert.equal(p.s.turn, 0);
    p = debut('jonchets', {joueurs: 2, suite: '3'}); for (let k = 0; k < 3; k++) { assert.equal(p.s.turn, 0, `bâton ${k + 1}`); joue(p, JO.hint(p.s)); } assert.equal(p.s.turn, 1, 'trois de suite au plus');
});
t('🥢 Jonchets : seul, trois fautes et c’est fini ; à deux, douze fautes à la suite', () => {
    let p = trois(); joue(p, {k: 2}); for (let k = 0; k < 3; k++) { assert.ok(!p.s.over); joue(p, {k: 0}); } assert.ok(p.s.over); assert.equal(p.s.end, 'erreurs'); let r = JO.result(p.s, p.c); assert.deepEqual(cl(r.win), []); J.phrase(r.text, 'fin'); assert.equal(r.text[1].n, 3); assert.equal(r.text[1].r, 2);
    p = trois(); joue(p, {k: 1}); joue(p, {k: 0}); joue(p, {k: 2}); r = JO.result(p.s, p.c); assert.deepEqual(cl(r.win), [0]); assert.equal(r.text[0], 'Table vide sans une erreur : {n} points !');
    p = trois({joueurs: 2}); for (let k = 0; k < 12; k++) { assert.ok(!p.s.over); joue(p, {k: 0}); } assert.ok(p.s.over); assert.equal(p.s.end, 'fautes'); assert.ok(JO.result(p.s, p.c).draw);
});
t('🥢 Jonchets : tirer sans trembler ; plus l’ancêtre est loin, plus il vaut', () => {
    let p = trois({joueurs: 2, rule: 'tirer'}); assert.equal(joue(p, {k: 2, tr: 60}).why, ''); assert.equal(joue(p, {k: 1, tr: 100}).why, 'tremble', 'la main a tremblé'); assert.equal(p.s.L.length, 2);
    assert.ok(JO.slack(p.s, {soft: '2'}, 0) > JO.slack(p.s, {soft: '1'}, 0) && JO.slack(p.s, {soft: '1'}, 0) > JO.slack(p.s, {soft: '0'}, 0), '« On pardonne » change la marge');
    const l = Array.from({length: 12}, (_, i) => ({...J.gens(1)[0], id: i + 1, gen: 2 + i % 8})); p = debut('jonchets', {n: 12}, 'b', l); for (const q of p.s.L) assert.equal(q.g, Math.min(5, l[q.k].gen - 2), 'un trait de plus par génération');
    // l'ordinateur ne touche un bâton couvert que par erreur : difficile, presque jamais
    let faux = 0; p = debut('jonchets', {n: 48}); for (let i = 0; i < 200; i++) if (JO.above(p.s, JO.at(p.s, JO.ai(cl(p.s), p.c, 'difficile', X(p.c, [], `e${i}`)).k)).length) faux++; assert.ok(faux > 0 && faux < 40, `${faux} fautes sur 200`);
});

/* ═════ 🎳 Le quillier ═════ */
const lancer = (c, m, pins, h = [0, 0, 0]) => QU.roll(pins, c, {e: 0, ...m}, h);
t('🎳 Quillier : même visée et même graine, même lancer ; à côté, rien ne tombe', () => {
    const a = debut('quillier'), b = debut('quillier'); for (const m of [{a: -91, f: 80, e: 20}, {a: -86.5, f: 60, e: -40}, {a: -95, f: 100, e: 0}]) assert.equal(JSON.stringify(joue(a, m)), JSON.stringify(joue(b, m)), 'le même film'); assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
    const c = conf('quillier'), pins = debut('quillier').s.pins; assert.equal(pins.length, 9); assert.equal(lancer(c, {a: -90, f: 0}, pins).pins.length, 9);
    const seule = [[-150, 400, 1]]; assert.equal(lancer(c, {a: -72, f: 80}, seule).down.length, 0, 'visée à droite, quille à gauche'); assert.equal(lancer(c, {a: -90, f: 80}, [[0, 400, 1]]).down.length, 1, 'tout droit : touchée');
});
t('🎳 Quillier : la grosse boule en renverse plus, la trapue résiste mieux, l’effet dévie', () => {
    const tot = r => { const c = conf('quillier', r); let n = 0; for (let i = 0; i < 24; i++) { const s = QU.create(c, X(c, [], `m${i}`)); n += lancer(c, {a: -96 + (i % 12), f: 60 + i}, s.pins).down.length; } return n; };
    const g = tot({ball: 6}), p = tot({ball: 1}), h = tot({}), tr = tot({shape: 'trapue'}); assert.ok(g > p * 1.4, `grosse ${g}, petite ${p}`); assert.ok(h > tr, `haute ${h}, trapue ${tr}`);
    const c = conf('quillier'), x = e => { const f = QU.roll([[0, 2000, 1]], c, {a: -90, f: 50, e}, [0, 0, 0], true).frames, k = f.find(z => z[1] > 500); return k[0]; }; assert.ok(x(-100) < -20 && x(100) > 20 && Math.abs(x(0)) < 1, `effet ${x(-100)} ${x(0)} ${x(100)}`);
    for (const [set, n, roi] of [['9', 9, 4], ['8', 8, 1], ['6', 6, 1]]) { const q = debut('quillier', {set}); assert.equal(q.s.pins.length, n); assert.ok(q.E.points(q.s, q.c, null, {}).find(o => o.id === `q${roi}`).label[0].includes('roi')); }
});
t('🎳 Quillier : total exact, on dépasse, on tombe juste', () => {
    const p = debut('quillier', {mode: 'exact', target: 15, joueurs: 2}); p.s.sc = [12, 0]; p.s.base = 12; // il en manque trois
    p.s.pins = p.s.pins.map((x, i) => [i === 0 ? 0 : 190, i === 0 ? 400 : 200 + i * 60, i === 0 ? 1 : 0]); p.s.h = [0, 0, 0]; joue(p, {a: -90, f: 80, e: 0}); assert.equal(p.s.sc[0], 13); assert.equal(p.s.turn, 0, 'il reste un lancer'); assert.equal(p.s.pins.filter(x => x[2]).length, 9, 'tout est par terre : on relève');
    p.s.h = [0, 0, 0]; const n = lancer(p.c, {a: -90, f: 90}, p.s.pins).down.length; assert.ok(n > 2, `${n} quilles`); joue(p, {a: -90, f: 90, e: 0}); assert.equal(p.s.sc[0], 12, 'dépassé : le tour ne compte pas'); assert.equal(p.s.turn, 1);
    p.s.sc[1] = p.s.base = 14; p.s.h = [0, 0, 0]; p.s.pins = p.s.pins.map((x, i) => [i ? 190 : 0, i ? 200 + i * 60 : 400, i ? 0 : 1]); joue(p, {a: -90, f: 80, e: 0}); assert.ok(p.s.over); const r = QU.result(p.s, p.c); assert.deepEqual(cl(r.win), [1]); assert.equal(r.text[0], '{name} gagne : {t} tout juste.');
});
t('🎳 Quillier : le roi par terre annule le tour ; seul debout, il double', () => {
    let p = debut('quillier', {mode: 'roi', joueurs: 2}); const pose = (ids, roi) => { p.s.h = [0, 0, 0]; p.s.pins = p.s.pins.map((x, i) => (i === ids ? [0, 400, 1] : i === 4 ? [roi[0], roi[1], 1] : [190, 200 + i * 60, 0])); };
    p.s.got = 4; p.s.sc[0] = 4; pose(5, [-180, 640]); joue(p, {a: -90, f: 80, e: 0}); assert.equal(p.s.sc[0], 10, '4 + 1, comptés double'); assert.equal(p.s.turn, 1);
    p.s.sc[1] = 3; p.s.got = 3; p.s.th = 1; p.s.pins = p.s.pins.map((x, i) => (i === 4 ? [0, 400, 1] : [150, 640, i === 8 ? 1 : 0])); p.s.h = [0, 0, 0]; joue(p, {a: -90, f: 80, e: 0}); assert.equal(p.s.sc[1], 0, 'le roi tombe : plus rien'); assert.equal(p.s.turn, 0);
});
t('🎳 Quillier : le film part des quilles debout, montre autant de quilles couchées que de points, et finit sur la suite de la partie', () => {
    const p = debut('quillier', {}), prev = cl(p.s), info = joue(p, {a: -91.5, f: 80, e: 0}), v = i => QU.film(p.s, {info, prev, t: i}), a = v(0); assert.ok(info.n > 2 && a.run && a.sum.sc[0] === 0);
    assert.deepEqual(cl(a.list.map(q => [q.x, q.z, q.th])), prev.pins.map(q => [q[0], q[1], 0]), 'au départ, chaque quille est à sa place'); let loin = 0, bas = 0;
    for (let i = 0; i <= 80; i++) { const f = v(i / 81); assert.ok([...f.b, f.say, ...f.list.flatMap(q => [q.x, q.z, q.th, q.dx, q.dz])].every(Number.isFinite)); loin = Math.max(loin, f.b[1]); bas = Math.max(bas, f.list.filter(q => q.th > 1.5).length); }
    assert.ok(loin > 450, 'la boule va jusqu’aux quilles'); assert.equal(bas, info.n); const z = v(.9999), fin = v(1); assert.deepEqual(cl(z.list.filter(q => q.al == null || q.al > .5).map(q => q.i).sort()), cl(fin.list.map(q => q.i))); assert.ok(!fin.run && fin.sum === p.s && z.sum.sc[0] === info.n);
    const x0 = QU.aim(p.s, p.c).from[0], droit = QU.track(p.c, {a: -90, f: 70}, 330), tourne = QU.track(p.c, {a: -90, f: 40, e: 100}, 330); assert.ok(droit.every(q => Math.abs(q[0] - x0) < 1) && tourne[tourne.length - 1][0] > x0 + 10, 'le chemin montré suit l’effet');
});
t('🎳 Quillier : vue de haut, aucune quille ne sort de la piste, ni debout, ni en tombant, ni couchée', () => {
    let n = 0, bord = 0; for (const [set, shape, long, larg] of [['9', 'haute', 190, 30], ['8', 'trapue', 148, 38], ['6', 'haute', 190, 30]]) { const c = conf('quillier', {set, shape, ball: 6}); for (let i = 0; i < 24; i++) { const s = QU.create(c, X(c, [], `b${i}`)), f = QU.roll(s.pins, c, {a: -100 + i % 21, f: 100 - i, e: 0}, [0, 0, 0], true).frames;
        for (const im of f) for (const [, x, z, th, dx, dz] of im.slice(3)) { const l = long * Math.sin(th); for (const [a, b] of [[x, z], [x + dx * l, z + dz * l]]) { n++; assert.ok(Math.abs(a) <= 205 - larg * .3 && b <= 812 - larg * .3, `${set} ${shape} : ${Math.round(a)}, ${Math.round(b)}`); if (Math.abs(a) > 170 || b > 780) bord++; } } } } assert.ok(bord > 100, 'des quilles vont jusqu’au bord'); return `${n} positions`;
});
t('🎳 Quillier : les équipes, et combien de joueurs il faut', () => {
    const d = D('quillier'); assert.ok(d.check(conf('quillier', {teams: '2', joueurs: 3})), 'trois joueurs : pas d’équipes égales'); assert.equal(d.check(conf('quillier', {teams: '2', joueurs: 4})), null);
    const c = conf('quillier', {teams: '2', joueurs: 4, rounds: '1'}), s = QU.create(c, X(c)); s.sc = [3, 5, 4, 1]; s.over = true; s.end = 'tours'; const r = QU.result(s, c); assert.deepEqual(cl(r.win), [0, 2]); assert.equal(r.text[1].name, 'Les MAZAUD'); assert.equal(r.text[1].n, 7);
});

/* ═════ 🐸 Le tonneau ═════ */
t('🐸 Tonneau : la gueule, le dernier palet double, chacun son tour', () => {
    const p = debut('tonneau', {n: 3, joueurs: 2}), T = TO.targets(p.c); assert.equal(T[0].p, 1000); assert.ok(T.every(q => q.p <= 1000)); assert.ok(T.slice(1).every(q => q.r > T[0].r), 'la gueule est la plus petite');
    joue(p, {x: 500, y: 332}); assert.equal(p.s.sc[0], 1000); joue(p, {x: 455, y: 575}); assert.equal(p.s.sc[0], 1000, 'sur le bois : rien'); joue(p, {x: 330, y: 270}); assert.equal(p.s.sc[0], 1600, '300 comptés double'); assert.equal(p.s.turn, 1);
    joue(p, {x: 20, y: 20}); joue(p, {x: 500, y: 525}); joue(p, {x: 20, y: 20}); assert.ok(p.s.over); assert.deepEqual(cl(p.s.sc), [1600, 60]); assert.deepEqual(cl(TO.result(p.s, p.c).win), [0]);
});
t('🐸 Tonneau : treize trous, ponts, moulinet, mes points, lancer tendu', () => {
    let c = conf('tonneau', {holes: '13', mill: true, bridge: true}); assert.equal(TO.targets(c).length, 1 + 13 + 1 + 2); assert.equal(TO.targets(conf('tonneau')).length, 10);
    c = conf('tonneau', {preset: 'petits', mill: true, bridge: true}); assert.ok(TO.targets(c).every(q => q.p >= 1 && q.p <= 10)); c = conf('tonneau', {preset: 'main', mypts: '7, 6, 5'}); assert.deepEqual(TO.targets(c).slice(0, 4).map(q => q.p), [7, 6, 5, 150]);
    const m = conf('tonneau', {mill: true}), s = {...debut('tonneau', {mill: true}).s, mill: 0}; assert.equal(TO.throwIt(s, m, {x: 500, y: 226}).at, 'moulin', 'sur une pale : renvoyé'); assert.equal(typeof TO.throwIt(s, m, {x: 514, y: 240}).at, 'number', 'entre les pales : il passe');
    const b = conf('tonneau', {bridge: true}), T = TO.targets(b), k = T.findIndex(q => q.k === 'pont'); assert.equal(TO.throwIt(s, b, {x: T[k].x, y: T[k].y + 16}).at, k); assert.equal(TO.throwIt(s, b, {x: T[k].x, y: T[k].y - 20}).at, 'pont');
    const bas = {x: 330, y: 345}; assert.equal(TO.throwIt(s, conf('tonneau'), bas).at, null, 'en cloche : il reste là'); const z = TO.throwIt(s, conf('tonneau', {arc: 'direct'}), bas); assert.equal(typeof z.at, 'number', 'tendu : il glisse jusqu’au trou'); assert.ok(z.path.length > 1);
});
t('🐸 Tonneau : la main tremble pareil pour une même graine', () => {
    const a = debut('tonneau'), b = debut('tonneau'); for (const m of [{x: 330, y: 270, g: 1}, {x: 500, y: 340, g: 1}, {x: 670, y: 520, g: 1}]) assert.equal(JSON.stringify(joue(a, m)), JSON.stringify(joue(b, m))); assert.equal(JSON.stringify(a.s), JSON.stringify(b.s)); assert.notEqual(JSON.stringify(debut('tonneau', {}, 'z').s.h), JSON.stringify(debut('tonneau').s.h));
});

/* ═════ 🎯 La cible ═════ */
const milieu = (c, n) => { const q = [[0, 0], ...CI.cells(c)].find(([g, i]) => CI.num(c, g, i) === n), b = CI.box(c, ...q), r = q[0] ? (b.r0 + b.r1) / 2 : 0, a = (b.a + b.b) / 2, z = {rond: [492, 490], demi: [492, 490], eventail: [492, 556]}[c.shape]; return {x: Math.round(z[0] + Math.cos(a) * r), y: Math.round(z[1] + Math.sin(a) * r)}; };
t('🎯 Cible : chaque case est à sa place dans l’arbre, dans les trois formes', () => {
    for (const shape of ['rond', 'demi', 'eventail']) for (const gens of [2, 3, 4, 5]) { const c = conf('cible', {shape, gens}), [W, H] = CI.size(c), l = CI.cells(c); assert.equal(l.length, 2 ** (gens + 1) - 2); assert.equal(new Set(l.map(q => CI.num(c, ...q))).size, l.length); for (const q of l) { const m = milieu(c, CI.num(c, ...q)); assert.deepEqual([...CI.find(c, m.x, m.y)], [...q], `${shape} ${gens} ${q}`); assert.ok(m.x > 0 && m.x < W && m.y > 0 && m.y < H); } assert.equal(CI.find(c, 10, H - 60), null, 'dans le coin : à côté'); }
    const c = conf('cible'); assert.ok(milieu(c, 2).y < milieu(c, 3).y, 'le père en haut, la mère en bas'); const b = conf('cible', {data: 'branche', branch: '3', gens: 2}); assert.deepEqual(CI.cells(b).map(q => CI.num(b, ...q)), [6, 7, 12, 13, 14, 15]);
});
t('🎯 Cible : les points doublent à chaque anneau ; une case vide compte double', () => {
    const p = debut('cible', {gens: 5, rounds: '10'}, 'a', arbre().map(x => ({...x, side: String(x.sosa)}))), pts = n => { const v = p.s.sc[0], i = joue(p, milieu(p.c, n)); return [p.s.sc[0] - v, i.say[0]]; };
    assert.deepEqual([1, 2, 4, 8, 16, 32].map(n => pts(n)[0]), [10, 20, 40, 80, 160, 320]); const [n7, say7] = pts(7); assert.equal(n7, 80, 'la mère de ta mère manque'); assert.equal(say7, 'Case vide : la mère de {name} reste à chercher. Points doublés : {n}.'); assert.equal(pts(14)[0], 160); const v = p.s.sc[0]; joue(p, {x: 14, y: 20}); assert.equal(p.s.sc[0], v, 'à côté : rien');
    const u = debut('cible', {rounds: '1', joueurs: 2}); for (let k = 0; k < 6; k++) { assert.equal(u.s.turn, k < 3 ? 0 : 1); joue(u, milieu(u.c, k < 3 ? 2 : 3)); } assert.ok(u.s.over, 'trois fléchettes chacun'); assert.ok(CI.result(u.s, u.c).draw);
});
t('🎯 Cible : l’ancêtre demandé compte cinq fois ; les ancêtres sans date', () => {
    const p = debut('cible', {mode: 'vise', rounds: '10'}); for (let k = 0; k < 8; k++) { const {n, name} = p.s.ask, g = Math.floor(Math.log2(n)), v = p.s.sc[0]; assert.ok(name && n % 7, 'on demande un ancêtre connu'); J.phrase(CI.status(p.s, p.c, ['Anne']), 'demande'); const i = joue(p, milieu(p.c, n)); assert.equal(p.s.sc[0] - v, 50 * 2 ** g); assert.ok(i.say[0].startsWith('C’était bien')); }
    const l = arbre(31).map(x => ({...x, side: String(x.sosa), by: x.sosa === 9 ? 0 : x.by})), q = debut('cible', {data: 'sansdate'}, 'a', l), pts = n => { const v = q.s.sc[0]; joue(q, milieu(q.c, n)); return q.s.sc[0] - v; }; assert.deepEqual([pts(1), pts(8), pts(9), pts(7), pts(14)], [0, 0, 80, 80, 160]);
});
t('🏆 Seul : une partie finie avec des points est réussie, et garde un record ; à zéro, ni l’un ni l’autre', () => {
    for (const [k, r] of [['quillier', {rounds: '1'}], ['tonneau', {n: 3}], ['cible', {rounds: '1'}]]) { const p = debut(k, r); p.s.over = true; p.s.end = 'tours'; let g = p.E.result(p.s, p.c); assert.deepEqual(cl(g.win), []); assert.equal(p.E.best(p.s, p.c), null, `${k} : zéro n’est pas un record`); p.s.sc[0] = 40; g = p.E.result(p.s, p.c); assert.deepEqual(cl(g.win), [0]); assert.equal(g.text[1].n, 40); assert.equal(p.E.best(p.s, p.c).v, 40); }
    const p = debut('quillier', {mode: 'exact'}); p.s.sc[0] = 31; p.s.over = true; p.s.end = 'juste'; p.s.win = 0; p.s.round = 4; assert.deepEqual(cl([QU.best(p.s, p.c).v, QU.best(p.s, p.c).low]), [4, true], 'tomber juste en moins de tours, c’est mieux');
});
t('🎯 Cible : une seule branche, l’ancêtre choisi est au centre et les générations se comptent depuis toi', () => {
    const l = arbre(127).map(x => ({...x, side: String(x.sosa)})), p = debut('cible', {data: 'branche', branch: '4', gens: 3, rounds: '10'}, 'a', l); let i = joue(p, milieu(p.c, 4)); assert.equal(i.say[0], 'Le centre, c’est {name} : {n} points.'); i = joue(p, milieu(p.c, 9)); assert.equal(p.s.sc[0], 30, 'premier anneau : 20 points'); assert.equal(i.say[1].g, 3, 'la mère de ton grand-père : génération 3'); i = joue(p, milieu(p.c, 35)); assert.equal(p.s.sc[0], 30 + 160, 'la 35 est vide : double'); assert.ok(!p.s.nm[8 * 7] && Object.keys(p.s.nm).every(n => { let k = Number(n); while (k > 7) k >>= 1; return k === 4; }), 'personne d’une autre branche');
});
t('🎯 Cible : sans arbre, on joue avec les numéros', () => { const p = debut('cible', {}, 'a', []); assert.ok(p.s.bare); joue(p, milieu(p.c, 9)); assert.equal(p.s.sc[0], 80); J.dessin(Z, 'cible', {E: CI, c: p.c, s: p.s, people: [], moves: []}); assert.ok(D('cible').panel(p.s, p.c).includes('Aucun ancêtre trouvé')); });
t('🎯 Cible : au départ, les proches vivants restent sans nom, un ancêtre présent deux fois garde ses deux cases', async () => {
    const f = (id, first, g, y, o = {}) => ({id, first, last: 'MAZAUD', g, job: '', photo: '', birth: y ? {date: {y}, place: 'Eymoutiers, Haute-Vienne'} : null, bapt: null, death: null, living: 0, priv: 0, start: 0, mem: 0, ...o});
    const persons = [f(1, 'Lou', 'f', 1990, {living: 1, start: 1}), f(2, 'Paul', 'm', 1960, {living: 1}), f(3, 'Rose', 'f', 1930), f(4, 'Jean', 'm', 1900), f(5, '', 'f', 1902), f(6, 'Louis', 'm', 0), f(8, 'Pierre', 'm', 1870, {mem: 1})], api = [];
    Z.w.LCNDA_JEUX_FAMILLE.loadData = async () => ({persons, families: []}); Z.w.LCNDA_APP.sosaMap = () => ({}); Z.w.LCNDA_APP.api = async (a, q) => { api.push(a); if (a === 'sosa_map') { assert.equal(q.root_id, 1); return {root_id: 1, map: {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 8: 8}, multi: {4: [4, 12]}}; } return {rows: [{name: 'Eymoutiers', county: 'Haute-Vienne', state: 'Limousin'}], hasMore: false}; };
    const d = D('cible'), c = conf('cible', {gens: 3}), l = [], r = await d.prepare(c, l); assert.deepEqual(cl(r.hid), [2, 8], 'ton père est vivant, 8 est en mémoire : cachés'); assert.deepEqual(cl(r.same), {12: 4}); assert.deepEqual(l.map(x => [x.side, x.first, x.region]), [['3', 'Rose', 'Limousin'], ['4', 'Jean', 'Limousin'], ['5', 'MAZAUD', 'Limousin'], ['6', 'Louis', '']]);
    Object.assign(c, r); const p = debut('cible', {}, 'a', l); p.c = c; p.s = CI.create(c, X(c, l)); assert.ok(!JSON.stringify(p.s).includes('Paul') && !JSON.stringify(p.s).includes('Pierre'), 'leur nom n’est nulle part'); assert.equal(p.s.nm[12], p.s.nm[4]);
    assert.equal(joue(p, milieu(c, 2)).say[0], 'Un proche vivant ou une fiche privée, génération {g} : {n} points.'); { const z = joue(p, milieu(c, 9)).say; assert.equal(z[0], 'Case vide : la mère de {name} reste à chercher. Points doublés : {n}.'); assert.equal(z[1].name, 'Jean MAZAUD'); } assert.equal(joue(p, milieu(c, 7)).say[0], 'Case vide : la mère de {name} reste à chercher. Points doublés : {n}.');
    persons.forEach(x => { if (x.id === 6) x.birth = {date: {y: 1904}, place: ''}; }); const c2 = conf('cible', {gens: 2, data: 'sansdate'}); assert.equal((await d.prepare(c2, [])).error, undefined, 'la case 7 est vide : il reste à chercher'); persons.push(f(7, 'Anne', 'f', 1905)); Z.w.LCNDA_APP.api = async a => (a === 'sosa_map' ? {root_id: 1, map: {1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7}} : Promise.reject(new Error('non')));
    const e = await d.prepare(c2, []); assert.ok(e.error, 'tout est daté'); J.phrase(e.error, 'refus'); delete Z.w.LCNDA_JEUX_FAMILLE.loadData; assert.ok((await d.prepare(conf('cible'), [])).hid, 'sans réponse du serveur, on joue quand même'); return `${api.length} lectures`;
});

/* ═════ Ce qu'on touche, au doigt et au clavier ═════ */
t('⌨️ Quillier, tonneau, cible : chaque bouton du plateau a son nom, sa taille, et mène à un coup', () => {
    let n = 0; const voir = (k, r) => { const p = debut(k, r), [W, H] = p.E.size(p.c), L = p.E.points(p.s, p.c, null, {me: 0}); assert.ok(L.length); assert.equal(new Set(L.map(x => x.id)).size, L.length); for (const x of L) { n++; J.phrase(x.label, `${k} ${x.id}`); if (x.k !== 'btn') { const w = x.w || 2 * x.r, h = x.h || 2 * x.r; assert.ok(w >= 40 && h >= 40, `${k} ${x.id} : ${w} × ${h}`); assert.ok(x.x >= 0 && x.y >= 0 && x.x <= W && x.y <= H); } const o = p.E.tap(p.s, p.c, String(x.id), null); if (o.move) { const s = cl(p.s); J.phrase(p.E.tell(s, o.move, p.c), 'coup'); p.E.play(s, cl(o.move), p.c, X(p.c, p.l, 1)); } else assert.ok('sel' in o); } };
    for (const [k, l] of [['quillier', [{}, {set: '8'}, {set: '6', shape: 'trapue'}]], ['tonneau', [{}, {holes: '13', mill: true, bridge: true}, {how: 'doigt'}]], ['cible', [{}, {gens: 5}, {shape: 'demi', gens: 5}, {shape: 'eventail', gens: 5}, {mv: 'fixe'}]]]) for (const r of l) { voir(k, r); animes(() => voir(k, r)); } return `${n} boutons`;
});
t('⌨️ Les curseurs : la visée tombe où l’on glisse', () => {
    for (const [k, l] of [['tonneau', [[330, 270], [500, 340], [730, 400]]], ['cible', [[500, 200], [200, 600], [820, 500]]]]) { const p = debut(k), z = p.E.aim(p.s, p.c); for (const [x, y] of l) { const m = p.E.aimMove(p.s, p.c, {a: Math.atan2(y - z.from[1], x - z.from[0]) * 180 / Math.PI, f: z.f[0] + (z.f[1] - z.f[0]) * Math.hypot(x - z.from[0], y - z.from[1]) / z.reach}); assert.ok(Math.abs(m.x - x) <= 1 && Math.abs(m.y - y) <= 1 && m.g === 1, `${k} ${x},${y} → ${JSON.stringify(m)}`); assert.ok(z.a[0] <= Math.atan2(y - z.from[1], x - z.from[0]) * 180 / Math.PI); } }
    const m = QU.aimMove({}, {fx: 35}, {a: -93.26, f: 71.4}); assert.deepEqual(cl(m), {a: -93.3, f: 71, e: 35});
});
t('▶ Tonneau et cible : un seul bouton arrête le trait, puis lance là où on l’a vu', () => animes(() => {
    let p = debut('tonneau'); assert.equal(TO.aim(p.s, p.c), null, 'pas de visée au doigt : le trait bouge'); let o = TO.tap(p.s, p.c, 'go', null); assert.equal(o.sel.ph, 1); TO.seen = o.sel.t0 + 700; o = TO.tap(p.s, p.c, 'go', o.sel); assert.equal(o.sel.ph, 2); assert.ok(o.sel.x >= 200 && o.sel.x <= 800); const x = o.sel.x; TO.hold = o.sel.t0 + 350; TO.seen = o.sel.t0 + 900; const a = TO.tap(p.s, p.c, 'zone', o.sel).move; TO.hold = 0; TO.seen = o.sel.t0 + 350; assert.deepEqual(cl(TO.tap(p.s, p.c, 'go', o.sel).move), cl(a), 'l’instant de l’appui compte, pas celui du clic'); assert.equal(a.x, x); assert.ok(a.y >= 225 && a.y <= 575); assert.equal(a.g, undefined, 'pas de main qui tremble en plus');
    p = debut('cible'); assert.equal(CI.aim(p.s, p.c), null); o = CI.tap(p.s, p.c, 'go', null); const vus = new Set(); for (let k = 0; k < 40; k++) { CI.seen = o.sel.t0 + k * 260; const m = CI.tap(p.s, p.c, 'go', o.sel).move, q = CI.find(p.c, m.x, m.y); assert.ok(m.x > 0 && m.x < 1000); if (q) vus.add(q.join()); } assert.ok(vus.size > 12, `le viseur passe sur ${vus.size} cases`); assert.ok(CI.aim(p.s, conf('cible', {mv: 'fixe'})), 'viseur fixe : on glisse'); assert.ok(TO.aim(p.s, conf('tonneau', {how: 'doigt'}))); TO.seen = CI.seen = 0; return `${vus.size} cases survolées`;
}));

/* ═════ Les gestes, avec un petit écran inventé ═════ */
const monde = Z.Z.register.constructor('return globalThis')();
class El extends EventTarget { constructor(o) { super(); Object.assign(this, {dataset: {}, style: {}, isConnected: true}, o); } setPointerCapture() {} getBoundingClientRect() { return {left: 0, top: 0, width: 500, height: 400}; } closest(s) { return this.pere?.[s] ?? null; } querySelector(s) { return this.fils?.[s] || null; } }
const ev = (type, o = {}) => Object.assign(new Event(type, {bubbles: true, cancelable: true}), {button: 0, pointerId: 1, detail: 1, ...o});
const ecran = () => { monde.Event = Event; const fen = new EventTarget(); Z.w.addEventListener = fen.addEventListener.bind(fen); const trait = new El(), board = new El({fils: {}}), wrap = new El({fils: {'[data-jt-board]': board, '[data-jt-a]': trait}, parentElement: {}}), root = new El({pere: {'.jt-wrap': wrap}}); return {fen, board, wrap, root, trait}; };
t('🥢 Jonchets : tirer du doigt, droit et lentement ; trop vite ou de travers, c’est une faute', () => {
    const p = trois({joueurs: 2, rule: 'tirer'}), e = ecran(), faits = [], notes = []; let peint = 0; e.trait.addEventListener('input', () => peint++); const x = {move: m => faits.push(m), note: n => notes.push(n), refresh: () => {}, signal: new AbortController().signal, s: p.s, c: p.c, off: false}; D('jonchets').onPanel(e.root, x); assert.equal(e.board.style.touchAction, 'none');
    // le bâton 1 est debout, de (400, 100) à (400, 500) ; l'écran fait 500 × 400 pour un plateau de 1000 × 800
    const geste = (x0, y0, dx, dy, n) => { e.board.dispatchEvent(ev('pointerdown', {clientX: x0, clientY: y0})); for (let i = 1; i <= n; i++) e.board.dispatchEvent(ev('pointermove', {clientX: x0 + dx * i, clientY: y0 + dy * i})); e.fen.dispatchEvent(ev('pointerup', {})); };
    geste(200, 200, 0, 1, 130); assert.equal(faits.length, 1); assert.equal(faits[0].k, 1); assert.ok(faits[0].tr < 100, `calme : ${faits[0].tr}`); assert.ok(peint > 20, 'le bâton suit le doigt'); assert.equal(joue(p, faits[0]).why, '');
    faits.length = 0; Object.assign(p, trois({joueurs: 2, rule: 'tirer'})); x.s = p.s; D('jonchets').onPanel(e.root, x); geste(200, 200, 1, .2, 60); assert.equal(faits.length, 1); assert.ok(faits[0].tr >= 100, 'de travers'); faits.length = 0; geste(200, 200, 0, 1, 20); assert.equal(faits.length, 0); assert.equal(notes.length, 1, 'lâché trop tôt : il revient'); geste(150, 150, 1, 0, 40); assert.ok(faits.length === 1 && faits[0].k === 0 && faits[0].tr >= 100, 'un bâton est dessus : ça bouge tout de suite');
    x.c = conf('jonchets', {n: 12, joueurs: 2}); faits.length = 0; D('jonchets').onPanel(e.root, x); assert.equal(e.board.style.touchAction, ''); e.board.dispatchEvent(ev('click', {clientX: 400, clientY: 150})); assert.deepEqual(faits, [{k: 2}], 'au toucher : le bâton sous le doigt, même loin de son bouton');
});
t('🎳 Quillier : le curseur de l’effet ; 🐸 🎯 l’instant où le doigt se pose', () => {
    const p = debut('quillier'), html = D('quillier').panel(p.s, p.c); assert.ok(html.includes('data-jt4-fx') && !/style=|on\w+=/.test(html)); const e = ecran(), i = new El({value: '-40', setAttribute(k, v) { this[k] = v; }}), txt = new El(); e.root.fils = {'[data-jt4-fx]': i, '[data-jt4-fxt]': txt}; D('quillier').onPanel(e.root, {c: p.c, s: p.s, off: false, signal: new AbortController().signal}); i.dispatchEvent(new Event('input')); assert.equal(p.c.fx, -40); assert.ok(txt.textContent.includes('40')); assert.equal(QU.aimMove(p.s, p.c, {a: -90, f: 70}).e, -40);
    for (const [k, E] of [['tonneau', TO], ['cible', CI]]) { const z = ecran(), b = {closest: s => (s.includes('"go"') ? {} : null)}, x = {signal: new AbortController().signal, off: false, c: {}, s: {}}; D(k).onPanel(z.root, x); E.on = true; E.seen = 1234; const d = ev('pointerdown'); Object.defineProperty(d, 'target', {value: b}); z.wrap.dispatchEvent(d); assert.equal(E.hold, 1234, `${k} : l’instant est noté`); E.hold = 0; x.off = true; D(k).onPanel(z.root, x); const d2 = ev('pointerdown'); Object.defineProperty(d2, 'target', {value: b}); z.wrap.dispatchEvent(d2); assert.equal(E.hold, 0, 'pas pendant un film'); E.on = false; E.seen = 0; }
});

/* ═════ L'ordinateur, les réglages ═════ */
t('🤖 Difficile bat facile, dans les quatre jeux', () => {
    const out = []; for (const [k, r, n] of [['jonchets', {n: 24}, 10], ['quillier', {rounds: '3'}, 4], ['tonneau', {n: 6}, 8], ['cible', {rounds: '3'}, 8]]) { let g = 0, d = 0; for (let i = 0; i < n; i++) { const fort = i % 2, p = J.partie(Z, k, {...r, joueurs: 2}, `duel${i}`, ({s, E, c, X: x}) => E.ai(cl(s), c, s.turn === fort ? 'difficile' : 'facile', x)), w = p.E.result(p.s, p.c).win; if (w.includes(fort)) g++; else if (w.length) d++; } assert.ok(g >= n * .7 && d <= n * .3, `${k} : ${g} à ${d}`); out.push(`${k} ${g} à ${d}`); } return out.join(', ');
});
t('🤖 Quillier : sur un appareil très lent, l’ordinateur répond quand même à temps', () => {
    const p = debut('quillier', {}), vrai = QU.worth; let n = 0; QU.worth = (...x) => { n++; const t0 = Date.now(); while (Date.now() - t0 < 15) { /* un appareil lent */ } return vrai(...x); };
    try { const t0 = Date.now(), m = QU.ai(p.s, p.c, 'difficile', X(p.c, [], 'x')), ms = Date.now() - t0; assert.ok(ms < 2000, `${ms} ms`); assert.ok(m.a >= -114 && m.a <= -66 && m.f >= 30 && m.f <= 100 && n > 20); return `${ms} ms, ${n} lancers essayés`; } finally { QU.worth = vrai; }
});
t('⚙️ Chaque réglage d’allure change le dessin, chaque ensemble prêt se prépare', () => {
    // le thème est posé avant le dessin, comme le fait le cadre : le fond, les lignes, l'ombre
    const SENS = {bd: [1, 1], bg: [-1, 1], hd: [1, -1], hg: [-1, -1], b: [0, 1], d: [1, 0]}, theme = c => { const [sx, sy] = SENS[c.ombd] || SENS.bd, dark = c.bg ? Z.D.ink(c.bg) === '#ffffff' : c.fond === 'sombre'; Z.D.theme(dark ? 'sombre' : 'clair', {contrast: !!c.contrast, line: c.line, k: (Number(c.lw) || 100) / 100, shade: c.ombc, sx, sy, sk: (Number(c.omb) >= 0 ? Number(c.omb) : 100) / 100}); };
    let n = 0; const trace = (k, r) => { const p = debut(k, {...r}), f = [], g = Z.D.fake(1000, 1100).getContext('2d'), noter = new Proxy(g, {get: (o, a) => { const v = o[a]; return typeof v === 'function' ? (...q) => { f.push(`${String(a)}(${q.map(x => (typeof x === 'object' ? '' : x)).join()})`); return v.apply(o, q); } : v; }, set: (o, a, v) => { o[a] = v; if (typeof v !== 'object') f.push(`${String(a)}=${v}`); return true; } }), [W, H] = p.E.size(p.c); theme(p.c);
        const v = {D: Z.D, W, H, sel: null, pts: [], t: 1, m: null, info: null, prev: null, hint: null, last: null, people: p.l, names: ['Anne', 'Jean'], colors: ['#0066cc', '#cc0014'], me: null, aim: null, now: 0, print: false, big: !!p.c.big, contrast: !!p.c.contrast, sign: !!p.c.sign, line: p.c.line || '', bg: p.c.bg || '', T: x => x, say: x => x, size: z => z * (p.c.big ? 1.28 : 1), cache: (nom, fn) => { fn(noter, W, H); return null; }}; p.E.draw(noter, p.s, p.c, v); Z.D.theme('clair'); return f.join('\n'); };
    for (const k of ['jonchets', 'quillier', 'tonneau', 'cible']) {
        for (const f of Z.Z.fieldsOf(D(k))) {
            if (!f.look || ['house', 'moves', 'speed', 'snd', 'vit', 'fall', 'out'].includes(f.k)) continue;
            // ce qu'il faut choisir pour que ce réglage se montre
            const base = {...(k === 'jonchets' ? {paint: /^col\d/.test(f.k) ? 'mes' : 'gen', ...(f.k === 'paint' ? {col1: '#00aa88'} : {}), n: f.k === 'above' ? 12 : 48} : {}), ...(f.k === 'boardc' ? {board: 'mien'} : {}), ...(f.k === 'discc' ? {disc: 'mien'} : {}), ...(/^tn/.test(f.k) ? {teams: '2', joueurs: 2} : {})};
            const vals = f.k === 'fond' ? ['clair', 'sombre'] /* « comme l'app » : l'un des deux */ : f.k === 'bg' ? ['#ffffff', '#123456'] /* clair ou foncé : les traits suivent ; le cadre peint le fond */ : f.choices ? f.choices.map(x => x[0]) : f.type === 'check' ? [true, false] : f.type === 'color' ? [f.def || '#808080', '#123456'] : f.type === 'text' ? [f.def, 'Les DURAND'] : [f.min, f.max];
            if (f.k === 'above') { const p = debut(k, {above: true}), q = debut(k); assert.notEqual(JSON.stringify(JO.points(p.s, p.c, null, {})), JSON.stringify(JO.points(q.s, q.c, null, {}))); continue; }
            const tr = vals.map(x => trace(k, {...base, [f.k]: x})); assert.equal(new Set(tr).size, vals.length, `${k} : « ${f.label} » ne change pas le dessin`); n += vals.length;
        }
        const d = D(k); assert.ok(d.ready.length >= 2 && d.ready.length <= 4); for (const r of d.ready) { const c = conf(k, r.cfg); for (const [a, b] of Object.entries(r.cfg)) assert.equal(String(c[a]), String(b), `${k} ${r.k} : ${a}`); const p = debut(k, r.cfg); J.dessin(Z, k, {E: p.E, c: p.c, s: p.s, people: p.l, moves: []}); }
    } return `${n} dessins comparés`;
});
t('🖼 Chaque choix qui change le dessin a sa vignette, toutes différentes', () => {
    let n = 0; for (const k of ['jonchets', 'quillier', 'cible']) for (const f of D(k).fields.filter(x => x.sw || x.type === 'piece')) { const l = new Set(); assert.equal(typeof f.sw, 'function', `${k} ${f.k} : pas de vignette`); for (const [v] of f.choices) { const o = [], g = Z.D.fake(224, 144).getContext('2d'); Z.D.theme('clair'); f.sw(Z.D, new Proxy(g, {get: (q, a) => (typeof q[a] === 'function' ? (...x) => { o.push(`${String(a)}(${x.map(y => (typeof y === 'object' ? '' : y)).join()})`); return q[a](...x); } : q[a]), set: (q, a, y) => { q[a] = y; o.push(`${String(a)}=${y}`); return true; }}), v, 112, 72); assert.ok(o.length > 15 && !/NaN|undefined/.test(o.join()), `${k} ${f.k} ${v}`); l.add(o.join('\n')); n++; } assert.equal(l.size, f.choices.length, `${k} ${f.k} : deux vignettes pareilles`); } return `${n} vignettes`;
});
t('🖨 Imprimé : fond blanc, sans curseur ni surbrillance', () => { for (const k of ['jonchets', 'quillier', 'tonneau', 'cible']) { const p = debut(k, {big: true, contrast: true, sign: true}); J.dessin(Z, k, {E: p.E, c: p.c, s: p.s, people: p.l, moves: []}, {print: true, hint: p.E.hint ? p.E.hint(p.s, p.c, X(p.c)) : null}); } });

(async () => { for (const [n, f] of suite) { const t0 = Date.now(), r = await f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); } console.log(`${ok} vérifications ✓`); process.exit(0); })().catch(e => { console.error('✗', e); process.exit(1); });
