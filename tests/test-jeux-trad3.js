/* 🎲 Jeux traditionnels, 3e lot (assets/js/app-jeu-trad3.js, app-jeu-trad3-moteur.js) : le toton, les cubes aux six images, les jeux de cour, sans navigateur. */
'use strict';
const assert = require('assert'), J = require('./lib/jeux-trad.js'), Z = J.lot(3), A = Z.engines.toton, B = Z.engines.cubes, C = Z.engines.cour, F = Z.w.LCNDA_JEUX_TRAD3_FICHE, rng = Z.L.rng;
let ok = 0; const t = (n, f) => { const t0 = Date.now(); const r = f(); ok++; console.log(`✓ ${n} (${Date.now() - t0} ms)${r ? ' — ' + r : ''}`); };
const fiche = k => Z.defs.get(k).d, cfg = (k, r = {}, seed) => J.config(Z, fiche(k), r, seed), X = (graine, people = []) => ({rand: rng(String(graine)), people}), copie = x => JSON.parse(JSON.stringify(x)), somme = l => l.reduce((a, b) => a + b, 0);

/* ═════ ce que chaque réglage change ═════ */
const SENS = {bd: [1, 1], bg: [-1, 1], hd: [1, -1], hg: [-1, -1], b: [0, 1], d: [1, 0]};
/** f dessine avec l'allure choisie dans les réglages (trait, ombre, clair ou sombre), comme le fait le cadre (dress, app-jeu-trad.js) */
function habille(c, f) { const th = Z.D.theme, [sx, sy] = SENS[c.ombd] || SENS.bd; Z.D.theme = (n, o) => th(c.bg ? (Z.D.ink(c.bg) === '#ffffff' ? 'sombre' : 'clair') : n, {...o, line: c.line, k: (c.lw || 100) / 100, shade: c.ombc, sx, sy, sk: (c.omb ?? 100) / 100}); try { return f(); } finally { Z.D.theme = th; } }
/** chaque ordre de dessin, écrit dans out */
const note = (g, out) => new Proxy(g, {
    get: (o, k) => { const x = o[k]; return typeof x !== 'function' ? x : (...a) => { out.push(`${String(k)} ${a.map(v => (v && typeof v === 'object' ? '·' : v)).join()}`); return x(...a); }; },
    set: (o, k, v) => { out.push(`${String(k)}=${v && typeof v === 'object' ? '·' : v}`); o[k] = v; return true; }});
/** tout ce qu'on voit d'une partie après quelques coups : l'état, le dernier coup, ce qu'on peut toucher, les équipes, la règle, le panneau, et chaque ordre de dessin (à mi-mouvement) */
function vu(key, r, {coups = 2, media = {}, seed = 'vu', print = false, noms = false} = {}) {
    const d = fiche(key), E = d.engine(), c = cfg(key, r, seed), people = J.gens(d.people ? d.people(c) : 0), L = X('coups'), XX = i => Z.Z.makeX(c, people, i), s = E.create(c, XX(0)), out = [], of = Z.D.fake; let prev = null, info = null, m = null;
    for (let i = 0; i < coups && !s.over; i++) { const l = E.legal(s, c); m = l[Math.floor(L.rand() * l.length)]; prev = copie(s); info = E.play(s, m, c, XX(i + 1)); }
    Z.D.fake = (w, h) => { const f = of(w, h), g = note(f.getContext(), out); return {...f, getContext: () => g}; };
    try { habille(c, () => J.dessin(Z, key, {E, c, s, people, moves: m ? [m] : []}, {prev, m, info, t: .45, media, print, who: noms ? E.groups(c).map((x, i) => Array.from({length: x.n}, (_, j) => `${'ABCDEF'[i]}${j}`)) : null, size: n => n * (c.big ? 1.28 : 1)})); } finally { Z.D.fake = of; }
    return [JSON.stringify([E.size(c), s, info, E.points(s, c, null, {me: 0}), E.status(s, c, ['Anne', 'Jean']), E.groups?.(c)]), Z.Z.rulesHtml(d, c), d.panel ? d.panel(s, c, {people}) : '', ...out].join('\n');
}
const COMMUNS = ['big', 'contrast', 'sign', 'line', 'lw', 'bg', 'fond', 'omb', 'ombd', 'ombc'], champs = key => Z.Z.fieldsOf(fiche(key)).map(f => f.k); // les réglages d'allure que le cadre ajoute à toutes les fiches
const ALLURE = {big: [true], contrast: [true], line: ['#123456'], lw: [200], bg: ['#123456'], fond: ['sombre'], omb: [0], ombd: ['hg'], ombc: ['#123456']};
/** L : [réglages de départ, {réglage: [autres valeurs]}, options] ; chacun doit changer quelque chose, et deux choix ne donnent jamais la même chose */
function compte(key, L) {
    let n = 0; const essayes = new Set(), la = new Set(champs(key));
    for (const [base, C0, o] of L) { const depart = vu(key, base, o); for (const [k, V] of Object.entries(C0)) { if (!la.has(k)) { assert.ok(COMMUNS.includes(k), `${key} : le réglage ${k} n'existe pas`); continue; } essayes.add(k); const vus = new Set([depart]); for (const v of V) { const x = vu(key, {...base, [k]: v}, o); assert.ok(!vus.has(x), `${key} : le réglage ${k} = ${JSON.stringify(v)} ne change rien`); vus.add(x); n++; } } }
    return {n, essayes};
}
/** les réglages de la fiche, et ceux d'allure, qui n'ont pas été essayés */
const oublies = (key, essayes, ailleurs) => champs(key).filter(k => !essayes.has(k) && !ailleurs.includes(k) && (COMMUNS.includes(k) || fiche(key).fields.some(f => f.k === k)));

/** les vignettes d'une fiche : chacune dessine, à plat, et deux choix ne se ressemblent jamais */
function vignettes(key) {
    let n = 0; Z.D.theme('clair', {}); const of = Z.D.fake;
    for (const f of fiche(key).fields.filter(x => x.type === 'matter' || x.type === 'piece')) { const vus = new Map(); for (const [v, t] of f.choices) { const out = [], im = of(224, 144); Z.D.fake = (w, h) => { const q = of(w, h), g = note(q.getContext(), out); return {...q, getContext: () => g}; }; try { const g = note(im.getContext(), out); if (f.sw) f.sw(Z.D, g, v, 112, 72); else Z.D.matter(g, 0, 0, 112, 72, v); } finally { Z.D.fake = of; } const x = out.join('\n'); assert.equal(im._log.bad + im._log.soft, 0, `${key}, ${f.k} : ${t}`); assert.ok(im._log.n > 3, `${key}, ${f.k} : la vignette « ${t} » est vide`); assert.ok(!vus.has(x), `${key}, ${f.k} : « ${t} » est dessiné comme « ${vus.get(x)} »`); vus.set(x, t); n++; } }
    assert.ok(n, 'des vignettes'); return `${n} vignettes`;
}

/* ═════ 🌀 Le toton ═════ */
/** un lancer choisi : la face k de la toupie */
const face = (c, k) => { const n = A.nf(c), i = A.faces[n].indexOf(k); assert.ok(i >= 0, `la face ${k} existe`); return {rand: () => (i + .5) / n, people: []}; };
const pose = (c, b, pot, o = {}) => Object.assign(A.create(c, X('pose')), {b: b.slice(), pot}, o);

t('🌀 Toton : parties entières, dessin', () => { const b = J.eprouver(Z, 'toton', {parties: 2, max: 500, iaMs: 200, reglages: [{}, {joueurs: 6, nf: '6', end: 't20'}, {nf: '8', end: 'tout', faces: 'images', joueurs: 3}, {rule: 'gages', joueurs: 5, gages: 'Danse\nSaute'}, {rule: 'questions', src: 'moi'}, {rule: 'questions', src: 'arbre', nf: '8', joueurs: 4}, {moves: '', around: 'points', top: 'mien', paint: '#7c3aed', bg: '#335544', big: true, contrast: true}]}); return `${b.coups.join(', ')} coups`; });
t('🌀 Toton : chaque face fait ce qu’elle dit, aucun haricot ne se perd', () => {
    const c = cfg('toton', {nf: '8'}), va = (k, b, pot, conf = c) => { const s = pose(conf, b, pot, {n: b.length}), i = A.play(s, {a: 'spin'}, conf, face(conf, k)); assert.equal(s.pot + somme(s.b), pot + somme(b), `${k} : le compte y est`); assert.equal(somme(i.flow.filter(x => x.to === 'pot').map(x => x.n)) - somme(i.flow.filter(x => x.from === 'pot').map(x => x.n)), s.pot - pot, `${k} : les haricots montrés sont les bons`); return [s.b.join(), s.pot, i.say[0]]; };
    assert.deepEqual(va('tout', [5, 3], 7), ['11,2', 2, '{name} prend tout le pot : {n} haricots. Chacun en remet un.']); assert.deepEqual(va('tout', [5, 3], 1), ['5,2', 2, '{name} prend le dernier haricot. Chacun en remet un au pot.']);
    assert.deepEqual(va('rien', [5, 3], 7), ['5,3', 7, '{name} ne prend rien et ne met rien.']); assert.deepEqual(va('moitie', [5, 3], 8), ['9,3', 4, '{name} prend la moitié du pot : {n} haricots.']); assert.deepEqual(va('moitie', [5, 3], 7).slice(0, 2), ['9,3', 3], 'nombre impair : le haricot en trop est pour le joueur'); assert.deepEqual(va('moitie', [5, 3], 2), ['6,3', 1, '{name} prend la moitié du pot : un haricot.']);
    assert.deepEqual(va('mets1', [5, 3], 7), ['4,3', 8, '{name} met un haricot au pot.']); assert.deepEqual(va('mets1', [0, 3, 2], 7), ['0,3,2', 7, '{name} n’a plus de haricot à mettre.']); assert.deepEqual(va('mets2', [5, 3], 7), ['3,3', 9, '{name} met deux haricots au pot.']); assert.deepEqual(va('mets2', [1, 3, 2], 7), ['0,3,2', 8, '{name} met un haricot au pot.'], 'il ne met que ce qu’il a');
    assert.deepEqual(va('prends1', [5, 3], 7), ['6,3', 6, '{name} prend un haricot.']); assert.deepEqual(va('prends2', [5, 3], 7), ['7,3', 5, '{name} prend {n} haricots.']); assert.deepEqual(va('prends2', [5, 3], 1).slice(0, 2), ['5,2', 2], 'le pot vide se remplit'); assert.deepEqual(va('tous1', [1, 0, 4], 3), ['0,0,3', 5, 'Tout le monde met un haricot au pot.']);
    for (const [n, L] of Object.entries(A.faces)) { assert.equal(L.length, Number(n)); assert.equal(new Set(L).size, L.length, `${n} faces toutes différentes`); for (const k of ['tout', 'rien', 'moitie', 'mets1']) assert.ok(L.includes(k), `${n} faces : ${k}`); }
    const vues = new Set(), d = cfg('toton', {nf: '8'}); for (let i = 0; i < 200; i++) { const s = pose(d, [5, 5], 4); A.play(s, {a: 'spin'}, d, X(`face${i}`)); vues.add(s.face); } assert.equal(vues.size, 8, 'toutes les faces sortent');
});
t('🌀 Toton : la fin de la partie', () => {
    const fin = (r, graine) => { const c = cfg('toton', r), s = A.create(c, X('d')), x = X(graine); let n = 0; while (!s.over) { A.play(s, A.legal(s, c)[0], c, x); assert.ok(++n < 2000, 'la partie finit'); } return {s, c, n}; };
    for (let i = 0; i < 40; i++) {
        const joueurs = 2 + i % 5; let {s, c, n} = fin({joueurs, end: 't10', nf: ['4', '6', '8'][i % 3]}, `a${i}`), riches = s.b.filter(x => x > 0).length; assert.ok(n === 10 * joueurs || riches === 1, 'dix tours, sauf si un seul a encore des haricots'); assert.equal(s.pot + somme(s.b), joueurs * 11, 'neuf chacun, et deux par joueur au pot');
        const g = A.result(s, c), m = Math.max(...s.b); assert.deepEqual([...g.win], s.b.map((b, j) => (b === m ? j : -1)).filter(j => j >= 0), 'le plus riche gagne'); assert.deepEqual([...g.pts], s.b);
        ({s, n} = fin({joueurs, end: 'tout', beans: 5}, `b${i}`)); riches = s.b.filter(x => x > 0).length; assert.ok(riches === 1 || n === 60 * joueurs, 'un seul a encore des haricots, ou soixante tours');
    }
    const c = cfg('toton', {joueurs: 3}), dit = b => A.result(pose(c, b, 4, {over: true}), c).text; assert.match(dit([0, 6, 0])[0], /le seul à avoir encore des haricots/); assert.match(dit([2, 6, 0])[0], /gagne avec \{n\} haricots/); assert.match(dit([1, 1, 0])[0], /un haricot chacun/); assert.match(dit([4, 4, 1])[0], /\{n\} haricots chacun/); assert.equal(dit([4, 4, 1])[1].names, 'Anne, Jean');
    assert.deepEqual(A.legal(pose(c, [1, 1, 1], 3, {over: true}), c), []);
});
t('🌀 Toton : tes mots, tes gages, tes questions', () => {
    assert.deepEqual([...A.words(cfg('toton'))], ['Tout', 'Mets 1', 'La moitié', 'Rien']); assert.deepEqual([...A.words(cfg('toton', {words: 'Tot\nRes\nLa mitat'}))], ['Tot', 'Mets 1', 'La mitat', 'Res'], 'l’ordre annoncé : tout, rien, la moitié, mets 1');
    assert.deepEqual([...A.words(cfg('toton', {rule: 'gages', gages: ' Danse \n\nSaute'}))].slice(0, 2), ['Danse', 'Saute'], 'une ligne vide ne compte pas'); assert.equal(A.words(cfg('toton', {rule: 'gages', nf: '8'})).length, 8);
    const c = cfg('toton', {rule: 'questions', src: 'moi', quest: 'Où est né papi ?'}), s = A.create(c, X('q')); assert.deepEqual([...s.b], [0, 0]); assert.equal(s.pot, 4, 'le pot est la réserve'); A.play(s, {a: 'spin'}, c, {rand: () => 0, people: []}); assert.equal(s.ph, 'juge'); assert.equal(s.ask.q[0], 'Où est né papi ?');
    assert.deepEqual(A.legal(s, c).map(m => m.a), ['ok', 'no']); assert.deepEqual(A.points(s, c).map(x => x.id), ['ok', 'no'], 'pas de réponse à montrer'); const r = copie(s); A.play(s, {a: 'ok'}, c, X('q')); assert.deepEqual([s.pot, ...s.b, s.turn], [3, 1, 0, 1], 'réussi : un haricot'); A.play(r, {a: 'no'}, c, X('q')); assert.deepEqual([r.pot, ...r.b, r.turn], [4, 0, 0, 1], 'raté : rien');
    const z = pose(c, [2, 1], 1, {ph: 'juge', ask: {q: ['?', {}], r: ''}}); A.play(z, {a: 'ok'}, c, X('q')); assert.ok(z.over, 'le pot est vide : fini'); assert.deepEqual([...A.result(z, c).win], [0]);
});
t('🌀 Toton : les questions tirées de l’arbre ont la bonne réponse', () => {
    const G = [{id: 1, first: 'Jean', last: 'MAZAUD', by: 1801, dy: 1870, job: 'maçon', btown: 'Bugeat'}, {id: 2, first: 'Marie', last: 'LACOMBE', by: 1812, dy: 1845, job: 'fileuse', btown: 'Limoges'}, {id: 3, first: 'Louis', last: 'DURAND', by: 1790, dy: 0, job: '', btown: 'Eymoutiers'}, {id: 4, first: 'Anne', last: 'VALOMBRE', by: 0, dy: 0, job: 'meunière', btown: ''}].map(p => ({...p, name: `${p.first} ${p.last}`, g: '', gen: 5}));
    const nom = n => G.find(p => p.name === n), c = cfg('toton', {rule: 'questions', src: 'arbre', nf: '8'}), vues = new Set();
    const juste = {'Quel était le métier de {who} ?': v => nom(v.who).job, 'Quel est le lieu de naissance de {who} ?': v => nom(v.who).btown, 'Quelle est l’année de naissance de {who} ?': v => String(nom(v.who).by), 'Qui est né le premier, {a} ou {b} ?': v => (nom(v.a).by < nom(v.b).by ? v.a : v.b), 'Quel est le nom de famille de {first}, naissance en {year} ?': v => G.find(p => p.first === v.first && String(p.by) === v.year).last, 'Combien d’années a vécu {who} ?': v => String(nom(v.who).dy - nom(v.who).by), 'Quel ancêtre avait ce métier : {job} ?': v => G.find(p => p.job === v.job).name, 'Quel est le prénom de cet ancêtre : {last}, {place}, {year} ?': v => G.find(p => p.last === v.last && p.btown === v.place && String(p.by) === v.year).first};
    for (let i = 0; i < 400; i++) { const s = A.create(c, X('d')); A.play(s, {a: 'spin'}, c, X(`arbre${i}`, G)); const {q, r} = s.ask; assert.ok(juste[q[0]], `question connue : ${q[0]}`); assert.ok(r && r !== '0', 'il y a une réponse'); assert.equal(r, juste[q[0]](q[1]), q[0]); for (const v of Object.values(q[1])) assert.ok(v && v !== '0', 'pas de trou dans la question'); vues.add(q[0]); }
    assert.equal(vues.size, 8, 'les huit sortes de questions'); const s = A.create(c, X('d')); A.play(s, {a: 'spin'}, c, X('n', G)); assert.ok(A.points(s, c).some(x => x.id === 'rep')); const v = A.tap(s, c, 'rep'); assert.ok(!v.move && v.say[1].what === s.ask.r, 'voir la réponse n’est pas un coup');
    const z = A.create(c, X('d')); A.play(z, {a: 'spin'}, c, X('n', [])); assert.ok(A.QUEST.includes(z.ask.q[0]) && z.ask.r === '', 'aucun ancêtre : une question écrite'); assert.ok(!A.points(z, c).some(x => x.id === 'rep'));
});
t('🌀 Toton : le niveau de l’ordinateur', () => {
    const c = cfg('toton', {joueurs: 2}), s = A.create(c, X('d')); for (const l of ['facile', 'moyen', 'difficile']) assert.deepEqual({...A.ai(s, c, l, X(l))}, {a: 'spin'}, 'avec les haricots, seul le hasard décide');
    const g = cfg('toton', {rule: 'gages', joueurs: 2, pot: 5}); let fort = 0, faible = 0; for (let i = 0; i < 30; i++) { const z = A.create(g, X('d')), x = X(`duel${i}`), dur = i % 2; while (!z.over) A.play(z, A.ai(z, g, z.turn === dur ? 'difficile' : 'facile', x), g, x); if (z.b[dur] > z.b[1 - dur]) fort++; else if (z.b[dur] < z.b[1 - dur]) faible++; } assert.ok(fort >= 3 * faible && fort > 15, `difficile ${fort}, facile ${faible}`); return `aux gages, difficile gagne ${fort} fois sur 30, facile ${faible}`;
});
t('🌀 Toton : la toupie en papier', () => {
    for (const nf of ['4', '6', '8']) {
        const c = cfg('toton', {nf}), r = A.patron(c, {width: 185}), n = Number(nf); assert.equal(r.k, 1, 'grandeur nature sur une feuille A4'); assert.ok(r.w <= 185 && r.h <= 200, `${nf} faces : ${r.w} × ${r.h} mm`); assert.ok(!/NaN|undefined|Infinity/.test(r.svg)); assert.equal((r.svg.match(/<text /g) || []).length >= n, true, 'un mot par face'); assert.match(r.svg, /stroke-dasharray/); assert.ok((r.svg.match(/M/g) || []).length > 5 * n, 'faces, languettes, pointe, couvercle');
        const i = A.patron(cfg('toton', {nf, faces: 'images'}), {width: 185, img: k => `data:image/png;base64,${k}`}); assert.equal((i.svg.match(/<image /g) || []).length, n, 'une image par face'); const p = A.patron(c, {width: 120}); assert.ok(p.w <= 120.01 && p.k < 1, 'une petite feuille : réduit, jamais coupé');
    }
    // le bouton du panneau ouvre l'impression, avec ou sans la règle
    let o = null, clic = null; Z.w.LCNDA_UI = {openPrintDialog: x => { o = x; }}; const c = cfg('toton', {nf: '6'}); fiche('toton').onPanel({querySelector: () => ({addEventListener: (_, f) => { clic = f; }})}, {c}); clic(); const h = o.html({pageMm: [210, 297], regle: true}), h0 = o.html({pageMm: [210, 297], regle: false}); assert.ok(h.length > h0.length + 300 && /<svg/.test(h0) && !/undefined|NaN|\[object/.test(h), 'la feuille à découper'); assert.ok(!/ on\w+=/.test(h));
});
t('🌀 Toton : chaque réglage change quelque chose', () => {
    const {n, essayes} = compte('toton', [[{}, {rule: ['gages', 'questions'], top: ['couleurs', 'bleu', 'mien'], faces: ['mots', 'images'], nf: ['6', '8'], ink: ['#fedcba'], words: ['Tot'], around: ['points', 'hachures', 'lignes', 'quadrille'], beans: [12], pot: [4], end: ['t20', 'tout'], moves: ['court', ''], piece: ['jeton'], ...ALLURE}], [{top: 'mien'}, {paint: ['#123456']}], [{rule: 'questions'}, {src: ['arbre'], quest: ['Où est né papi ?']}, {coups: 1}], [{rule: 'gages'}, {gages: ['Danse']}, {coups: 1}]]);
    assert.deepEqual(oublies('toton', essayes, []), []); return `${n} valeurs, ${vignettes('toton')}`;
});

/* ═════ 🧊 Les cubes aux six images ═════ */
const noce = i => ({id: i, name: `Photo de noce ${i}`, src: `media/noce${i}.jpg`}), image = (w, h) => ({width: w, height: h, naturalWidth: w, naturalHeight: h, complete: true});
t('🧊 Cubes : parties entières, dessin', () => { const b = J.eprouver(Z, 'cubes', {parties: 2, max: 60, reglages: [{}, {n: '6', box: 'longue', joueurs: 2, goal: 'x'}, {n: '20', src: 'portraits', goal2: '2', model: false, board: 'bleu', around: 'hachures'}, {n: '30', box: 'longue', src: 'portraits', goal2: 'x', board: 'mien', boardc: '#7c3aed'}, {n: '30', src: 'photos', m2: noce(3), goal2: '1', moves: ''}, {big: true, contrast: true, name: false, bg: '#445566', line: '#ff0000'}]}); return `${b.coups.length} parties`; });
t('🧊 Cubes : tourner, finir, une autre image, le cube juste, mélanger', () => {
    const c = cfg('cubes', {goal: '2'}); let s = B.create(c, X('a')); assert.equal(s.goal, 2); assert.equal(s.g.length, 12);
    const debut = s.g[4], suite = []; for (let i = 0; i < 6; i++) { B.play(s, {a: 't', i: 4}, c, X('a')); suite.push(s.g[4]); if (s.over) break; } assert.equal(s.g[4], debut, 'six touchers : revenu au début'); assert.equal(new Set(suite).size, 6, 'les six images y passent');
    s = B.create(c, X('b')); let n = 0; s.g.forEach((_, i) => { while (s.g[i] !== 2) { assert.ok(!s.over); B.play(s, {a: 't', i}, c, X('b')); n++; } }); assert.ok(s.over); assert.equal(s.n, n); assert.deepEqual(B.legal(s, c), []); assert.deepEqual(B.points(s, c), []); const r = B.result(s, c); assert.equal(r.text[1].what, 'Le coq'); assert.equal(r.text[1].n, n); assert.match(B.result({...s, n: 1}, c).text[0], /en un seul geste\.$/);
    s = B.create(c, X('c')); s.g.fill(4); s.g[0] = 3; const i = B.play(s, {a: 't', i: 0}, c, X('c')); assert.ok(!s.over, 'une autre image n’est pas la bonne'); assert.match(i.say[0], /une autre image/); assert.equal(i.say[1].what, 'Le ballon');
    for (const graine of ['d', 'e', 'f']) { s = B.create(c, X(graine)); const faux = s.g.filter(x => x !== 2).length; for (let k = 0; k < faux; k++) { const av = s.g.slice(), m = B.play(s, {a: 'j'}, c, X(`${graine}${k}`)); assert.notEqual(av[m.i], 2, 'un cube faux'); assert.equal(s.g[m.i], 2, 'mis dans le bon sens'); assert.equal(av.filter((x, q) => x !== s.g[q]).length, 1, 'les autres ne bougent pas'); } assert.ok(s.over, 'et l’image est finie'); }
    s = B.create(c, X('g')); B.play(s, {a: 't', i: 0}, c, X('g')); B.play(s, {a: 'm'}, c, X('g')); assert.equal(s.n, 0, 'on recommence à compter'); assert.ok(!s.over);
});
t('🧊 Cubes : la boîte, le départ, les noms, à deux', () => {
    for (const box of ['carree', 'longue']) for (const n of ['6', '12', '20', '30']) for (const model of [true, false]) {
        const c = cfg('cubes', {box, n, model, goal: 'x'}), [nx, ny] = B.grid(c), g = B.geo(c); assert.equal(nx * ny, Number(n)); assert.ok(g.S >= 86, `${box} ${n} : des cubes assez gros pour le doigt (${g.S})`); assert.ok(g.OX >= 24 && g.OX + g.w <= 976 && g.OY >= 24 && g.OY + g.h <= g.H - 24, `${box} ${n} : la boîte est dans l'image`);
        if (g.m) { const k = g.card; assert.ok(k.x >= 0 && k.y >= 0 && k.x + k.w <= 1000 && k.y + k.h <= g.H, 'le modèle est dans l’image'); assert.ok(k.x >= g.OX + g.w + 24 || k.y + k.h <= g.OY - 24, 'et à côté de la boîte'); assert.ok(Math.abs(k.w / k.h - nx / ny) < 1e-6, 'aux mêmes proportions'); }
        for (let i = 0; i < 25; i++) { const s = B.create(c, X(`${box}${n}${i}`)), justes = s.g.filter(x => x === s.goal).length; assert.ok(!s.over && justes <= s.g.length / 2, `au départ, ${justes} cubes justes sur ${n}`); assert.ok(!s.g.every(x => x === s.g[0]), 'aucune image toute faite'); }
        const s = B.create(c, X('p')), P = B.points(s, c).filter(p => p.k === 'pick'); assert.equal(P.length, Number(n)); assert.equal(new Set(P.map(p => `${p.label[1].row}-${p.label[1].col}`)).size, Number(n), 'chaque cube a sa ligne et sa colonne'); assert.ok(P.every(p => p.w >= 40 && p.h >= 40));
    }
    const buts = new Set(); for (let i = 0; i < 60; i++) buts.add(B.create(cfg('cubes', {goal: 'x'}), X(`s${i}`)).goal); assert.equal(buts.size, 6, 'la surprise peut être chacune des six images');
    const d = fiche('cubes'), ph = cfg('cubes', {src: 'photos', m2: noce(7), goal2: '1'}); assert.deepEqual([...B.create(ph, X('p')).names], ['La ferme', 'Photo de noce 7', 'Le coq', 'Le bateau', 'Le ballon', 'L’aïeul'], 'les dessins complètent les photos'); assert.equal(d.check(ph), ''); assert.match(d.check(cfg('cubes', {src: 'photos'})), /au moins une photo/);
    const po = cfg('cubes', {src: 'portraits'}); assert.deepEqual([...B.create(po, X('p', J.gens(2))).names].slice(0, 3), ['Jean MAZAUD', 'Marie LACOMBE', 'Le coq'], 'moins de six ancêtres : les dessins complètent'); assert.equal(d.people(po), 6);
    const deux = cfg('cubes', {joueurs: 2}), s = B.create(deux, {...X('2'), n: 2}); B.play(s, {a: 't', i: 0}, deux, X('2')); assert.equal(s.turn, 1, 'chacun son tour'); while (!s.over) B.play(s, {a: 'j'}, deux, X(s.n)); assert.deepEqual([...B.result(s, deux).win], [0, 1], 'on gagne ensemble');
});
t('🧊 Cubes : les images à coller sur de vrais cubes', () => {
    let o = null, clic = {}; Z.w.LCNDA_UI = {openPrintDialog: x => { o = x; }}; const c = cfg('cubes', {n: '20'}), s = B.create(c, X('p')); fiche('cubes').panel(s, c, {people: []}); fiche('cubes').onPanel({querySelector: q => ({addEventListener: (_, f) => { clic[q] = f; }})}, {s, c}); clic['[data-jt3="coller"]'](); assert.ok(o, 'la fenêtre d’impression s’ouvre');
    const h = o.html({pageMm: [210, 297], cote: 40, quoi: 'six'}); assert.ok(!/undefined|NaN|\[object/.test(h) && !/ on\w+=/.test(h)); const large = [...h.matchAll(/<svg [^>]*width="([\d.]+)mm" height="([\d.]+)mm"/g)].map(m => [Number(m[1]), Number(m[2])]); assert.ok(large.length >= 12, 'cinq cubes de 40 mm ne tiennent pas dans la largeur : deux morceaux par image'); assert.ok(large.every(([w, H]) => w <= 186 && H <= 256), 'rien ne dépasse de la feuille');
    assert.ok(Math.abs(somme(large.map(([w, H]) => (w - .6) * (H - .6))) - 6 * 20 * 1600) < 1, 'six images de vingt carrés de 40 mm'); const une = o.html({pageMm: [210, 297], cote: 30, quoi: 'une'}); assert.equal((une.match(/<svg /g) || []).length, 1, 'une seule image, d’un seul morceau');
});
t('🧊 Cubes : chaque réglage change quelque chose', () => {
    const media = Object.fromEntries([1, 2, 3, 4, 5, 6].map(i => [`m${i}`, image(1600, 900 + i)])), six = i => [1, 2, 3, 4, 5, 6].map(i);
    const {n, essayes} = compte('cubes', [[{m1: noce(1)}, {src: ['photos', 'portraits']}, {media}], [{}, {goal: ['1', '2', '3', '4', '5'], n: ['6', '20', '30'], model: [false], box: ['longue'], board: ['blanc', 'bleu', 'mien'], name: [false], voice: [true], around: ['points', 'hachures', 'lignes', 'quadrille'], ...ALLURE}], [{board: 'mien'}, {boardc: ['#123456']}], [{src: 'portraits'}, {goal2: ['1', '2', '3', '4', '5']}],
        ...six(i => [{src: 'photos', goal2: String(i - 1)}, {[`m${i}`]: [noce(i)]}, {media: {[`m${i}`]: media[`m${i}`]}}]), ...six(i => [{src: 'photos', goal2: String(i - 1), [`m${i}`]: noce(i)}, {[`f${i}`]: ['gauche', 'droite', 'tout']}, {media}]), [{src: 'photos', goal2: '0', m1: noce(1)}, {f1: ['haut', 'bas']}, {media: {m1: image(600, 1600)}}]]);
    assert.ok(!cfg('cubes', {moves: ''}).moves && cfg('cubes').moves, '« Il change d’un coup » : le cadre ne montre alors aucun mouvement'); assert.deepEqual(oublies('cubes', essayes, ['moves']), []); return `${n} valeurs, ${vignettes('cubes')}`;
});

/* ═════ 🏃 Jeux de cour ═════ */
const JEUX = Array.from(C.ORDER);
t('🏃 Cour : les neuf fiches, dessin', () => { const b = J.eprouver(Z, 'cour', {parties: 1, max: 20, reglages: [{}, ...JEUX.map((game, i) => ({game, n: [6, 7, 9, 13, 16, 19, 23, 27, 30][i], shape: ['long', 'carre', 'rond'][i % 3], board: ['blanc', 'bleu', 'noir', 'mien'][i % 4], fill: ['hachures', 'points', 'lignes', 'quadrille', 'uni'][i % 5], around: ['uni', 'points', 'quadrille'][i % 3], pion: i % 2 ? 'anneau' : 'plein', mark: ['nom', 'num', 'rien'][i % 3], sign: !(i % 2), big: i % 3 === 0, contrast: i % 4 === 1, line: i % 2 ? '#2878c8' : ''})), ...JEUX.map((game, i) => ({game, n: [30, 29, 28, 26, 24, 22, 20, 18, 6][i], shape: ['rond', 'long', 'carre'][i % 3], _tall: true, text: 'complete', kit: false, time: false}))]}); return `${b.coups.length} fiches`; });
t('🏃 Cour : de 6 à 30 personnes, tout le monde a sa place', () => {
    let n0 = 0; assert.equal(JEUX.length, 9); assert.deepEqual(JEUX.slice().sort(), Object.keys(F.COUR).sort(), 'un texte par jeu');
    for (const game of JEUX) for (const shape of ['long', 'carre', 'rond']) for (const _tall of [false, true]) for (let n = 6; n <= 30; n += _tall ? 4 : 1) {
        const c = {game, n, shape, _tall}, ou = `${game}, ${n} personnes, ${shape}${_tall ? ', debout' : ''}`, G = C.world(c), M = C.steps(game), gr = C.groups(c); n0++; assert.equal(M.length, F.COUR[game].steps.length, `${game} : une phrase par étape`); assert.equal(somme(gr.map(x => x.n)), n, `${ou} : les groupes font le compte`); assert.ok(gr.every(x => x.n > 0), ou);
        assert.ok(C.gap(G) >= 50 * G.z, `${ou} : deux personnes se marchent dessus`); let avant = null;
        M.forEach((_, k) => { for (const u of [0, .3, .7, 1]) { const {A: P} = C.scene(c, k, u); assert.equal(P.filter(p => !p.extra).length, n, `${ou} : tout le monde est là`); for (const p of P) assert.ok(p.x >= 0 && p.y >= 0 && p.x <= G.W && p.y <= G.H, `${ou} : quelqu’un sort de l’image`); if (u === 0 && avant) P.forEach((p, i) => assert.ok(Math.hypot(p.x - avant[i].x, p.y - avant[i].y) < .01, `${ou}, étape ${k + 1} : on repart d’où l’on était`)); if (u === 1) avant = P; } });
    }
    return `${n0} terrains`;
});
t('🏃 Cour : chacun a son pion, ses initiales ou son numéro, et reste sur le terrain', () => {
    let n0 = 0; const dedans = ['ber', 'epe', 'gen', 'coi', 'pou', 'cha']; // aux trois autres, on sort du terrain : la prison, l'arbitre, ceux qui n'ont plus de foulard
    for (const game of JEUX) for (const shape of ['long', 'carre', 'rond']) for (const n of [6, 7, 11, 14, 20, 25, 30]) {
        const c = cfg('cour', {game, n, shape}), ou = `${game}, ${n} personnes, ${shape}`, gr = C.groups(c), G = C.world(c), bord = Math.min(G.X, G.Y) + G.pad; n0++;
        C.steps(game).forEach((_, k) => { for (const u of [0, .4, .8, 1]) {
            const P = C.scene(c, k, u).A, places = C.seats(game, n, P); assert.equal(places.length, P.length); assert.equal(new Set(places.filter(x => x[0] >= 0).map(String)).size, n, `${ou} : chacun a son pion, et un seul`); places.forEach(([g, i], q) => { if (g >= 0) { assert.ok(i >= 0 && i < gr[g].n, ou); assert.equal(P[q].c, gr[g].col, `${ou} : à la couleur de son équipe`); } });
            if (dedans.includes(game)) for (const p of P) { const x = Math.abs(p.x - G.CX), y = Math.abs(p.y - G.CY), libre = G.rond ? bord - Math.hypot(x, y) : Math.min(G.X + G.pad - x, G.Y + G.pad - y); assert.ok(libre > 24 * G.z, `${ou}, étape ${k + 1} : un pion passe sur le bord du terrain`); }
        } });
        const who = gr.map((x, i) => Array.from({length: x.n}, (_, j) => `${'ABCDEF'[i]}${'abcdefghijklmnopqrstuvwxyzéèàçù'[j]}`)), ecrit = (r, o) => { const L = [], of = Z.D.fake, cc = {...c, ...r}; Z.D.fake = (w, h) => { const f = of(w, h), g = new Proxy(f.getContext(), {get: (q, a) => (a === 'fillText' ? (x, ...y) => { L.push(String(x)); return q.fillText(x, ...y); } : typeof q[a] === 'function' ? q[a].bind(q) : q[a]), set: (q, a, x) => { q[a] = x; return true; }}); return {...f, getContext: () => g}; }; try { J.dessin(Z, 'cour', {E: C, c: cc, s: {step: 0, still: true, turn: 0}, people: [], moves: []}, o); } finally { Z.D.fake = of; } return L; };
        const L = ecrit({mark: 'nom'}, {who}), N = ecrit({mark: 'num'}, {who}), R = ecrit({mark: 'rien'}, {who}), petit = 24 * G.z < 18; assert.ok(![...L, ...N, ...R].some(x => x.includes('…')), `${ou} : un texte est coupé`);
        if (game === 'ber') for (let i = 1; i <= Math.floor(n / 2); i++) assert.equal(R.filter(x => x === String(i)).length, 2, `${ou} : au béret, un numéro ${i} dans chaque équipe`);
        else if (!petit) { for (const x of who.flat()) assert.equal(L.filter(y => y === x).length, 1, `${ou} : ${x} est écrit une fois`); gr.forEach(x => { for (let i = 1; i <= x.n; i++) assert.ok(N.includes(String(i)), `${ou} : le numéro ${i}`); }); assert.ok(!R.some(x => /^\d+$/.test(x)), `${ou} : rien sur les pions`); }
    }
    for (const n of [6, 14, 20, 30]) { const c = cfg('cour', {game: 'coi', n}), K = C.colors(c, Z.D), L = C.groups(c).map(x => K[x.col]); assert.equal(new Set(L).size, L.length, 'aux quatre coins, chaque groupe a sa couleur'); }
    return `${n0} terrains`;
});
t('🏃 Cour : imprimée en noir et blanc, plus aucune couleur', () => {
    for (const game of JEUX) for (const fill of ['hachures', 'uni']) { const out = [], of = Z.D.fake, c = {...cfg('cour', {game, n: 30, fill, sign: true}), mono: true}; Z.D.fake = (w, h) => { const f = of(w, h), g = note(f.getContext(), out); return {...f, getContext: () => g}; }; try { for (let step = 0; step < C.steps(game).length; step++) J.dessin(Z, 'cour', {E: C, c, s: {step, still: true, turn: 0}, people: [], moves: []}, {print: true}); } finally { Z.D.fake = of; }
        const vues = new Set(out.map(x => /^(?:fill|stroke)Style=(#\w{6})$/.exec(x)?.[1]).filter(Boolean)); assert.ok(vues.size > 1); for (const x of vues) { const [r, g, b] = [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)); assert.ok(Math.max(r, g, b) - Math.min(r, g, b) < 16, `${game} : ${x} n’est ni noir, ni gris, ni blanc`); } }
    Z.D.theme('clair', {}); const avant = {...Z.D.C}; J.dessin(Z, 'cour', {E: C, c: {...cfg('cour'), mono: true}, s: {step: 0, still: true, turn: 0}, people: [], moves: []}, {}); assert.deepEqual({...Z.D.C}, avant, 'les couleurs de la boîte à dessin sont remises');
});
t('🏃 Cour : les équipes, équilibrées, par âge, par branche, au hasard', () => {
    const gens = (m, f = {}) => Array.from({length: m}, (_, i) => ({id: i + 1, name: `P${i + 1}`, age: 6 + (i * 13) % 70, branch: ['Mazaud', 'Lacombe'][i % 2], ...(typeof f === 'function' ? f(i) : f)})), deux = [{n: 10}, {n: 10}], mille = (how, list, sizes = deux, g = 'a') => C.teams(list, sizes, how, rng(g)).map(l => Array.from(l));
    for (const how of ['egal', 'age', 'branche', 'hasard']) for (const game of JEUX) for (const n of [6, 7, 13, 20, 30]) { const S = C.groups({game, n}), T = mille(how, gens(n), S, `${game}${n}`); assert.deepEqual(T.map(l => l.length), Array.from(S, x => x.n), `${how}, ${game}, ${n} : chaque groupe est plein`); assert.equal(new Set(T.flat().map(p => p.id)).size, n, 'chacun une seule fois'); S.forEach((s, j) => { if (s.calm) assert.equal(T[j][0].age, Math.max(...T.flat().map(p => p.age)), `${game} : la place où l’on ne court pas est au plus âgé`); }); }
    const moy = l => somme(l.map(p => p.age)) / l.length; let [a, b] = mille('egal', gens(20)); assert.ok(Math.abs(moy(a) - moy(b)) < 6, `équilibrées : ${moy(a)} et ${moy(b)} ans de moyenne`); assert.ok(Math.abs(a.filter(p => p.age < 15).length - b.filter(p => p.age < 15).length) <= 1, 'les petits sont partagés');
    [a, b] = mille('age', gens(20)); assert.ok(Math.max(...a.map(p => p.age)) <= Math.min(...b.map(p => p.age)), 'les jeunes ensemble'); [a, b] = mille('branche', gens(20)); assert.equal(new Set(a.map(p => p.branch)).size, 1, 'une branche par équipe'); assert.equal(new Set(b.map(p => p.branch)).size, 1); assert.notEqual(a[0].branch, b[0].branch);
    const trois = mille('branche', gens(20, i => ({branch: i < 12 ? 'Mazaud' : i < 16 ? 'Lacombe' : null}))); assert.deepEqual(trois.map(l => l.length), [10, 10], 'une branche trop grande déborde sur l’autre équipe'); const cote = l => l.filter(p => p.branch === 'Lacombe').length; assert.ok(cote(trois[0]) === 0 || cote(trois[0]) === 4, 'la petite branche reste ensemble');
    const h = ['a', 'b', 'c'].map(g => JSON.stringify(mille('hasard', gens(20), deux, g).map(l => l.map(p => p.id)))); assert.equal(new Set(h).size, 3, 'au hasard : une autre graine, d’autres équipes'); assert.equal(h[0], JSON.stringify(mille('hasard', gens(20), deux, 'a').map(l => l.map(p => p.id))), 'la même graine : les mêmes équipes');
    assert.deepEqual(mille('egal', gens(3)).map(l => l.length).sort(), [1, 2], 'moins de monde que de places : pas d’erreur'); mille('egal', gens(20, {age: null, branch: null}));
});
t('🏃 Cour : qui joue, qui attend, qui regarde', () => {
    const c = cfg('cour', {game: 'dix', who: 'invites', how: 'branche'}), tous = Array.from({length: 38}, (_, i) => ({id: i + 1, name: `P${i + 1}`, age: i < 3 ? 2 : i < 5 ? 91 : i === 5 ? null : 20 + i, branch: ['Mazaud', 'Lacombe', 'Durand'][i % 3]})), tm = {seed: 's1', out: [], put: {}}; const avant = JSON.stringify(c);
    const r = F.repartir(c, tm, tous, C), ids = l => Array.from(l, p => p.id); assert.equal(r.n, 30, 'trente au plus'); assert.equal(r.wait.length, 3, 'les autres attendent leur tour'); assert.deepEqual(ids(r.watch), [1, 2, 3, 4, 5], 'trop jeunes ou trop âgés : ils regardent'); assert.ok([...r.teams, r.wait].some(l => ids(l).includes(6)), 'sans date de naissance, on joue'); assert.equal(somme(r.teams.map(l => l.length)), 30); assert.equal(JSON.stringify(c), avant, 'les réglages de la partie ne reçoivent aucun nom');
    assert.equal(JSON.stringify(F.repartir(c, tm, tous, C)), JSON.stringify(r), 'rouvrir la fiche redonne les mêmes équipes'); assert.notEqual(JSON.stringify(F.repartir(c, {...tm, seed: 's2'}, tous, C).teams), JSON.stringify(r.teams), '« Refaire les équipes » en fait d’autres');
    assert.equal(F.repartir({...c, a0: 0, a1: 110}, tm, tous, C).watch.length, 0, 'les âges se règlent'); assert.ok(F.repartir({...c, a0: 30}, tm, tous, C).watch.length > 5);
    const qui = r.teams[0][0], sans = F.repartir(c, {...tm, out: [qui.id]}, tous, C); assert.ok(!sans.teams.flat().some(p => p.id === qui.id) && sans.gone[0].id === qui.id && sans.n === 30, 'retiré : quelqu’un prend sa place'); const ch = F.repartir(c, {...tm, put: {[qui.id]: 1, 9999: 0, [r.teams[1][0].id]: 7}}, tous, C); assert.ok(ch.teams[1].some(p => p.id === qui.id), 'changé d’équipe'); assert.equal(somme(ch.teams.map(l => l.length)), 30, 'un numéro inconnu ne casse rien');
    assert.ok(F.repartir(c, tm, tous.slice(5, 9), C).n === 4, 'quatre personnes : la fiche le dit, sans erreur');
    const L = Array.from(F.typed('Rose, 12 ans, Mazaud\n\n Paul ,41\nPaul\nLou, Durand\n<b>x</b>')); assert.deepEqual(L.map(p => [p.name, p.age, p.branch]), [['Rose', 12, 'Mazaud'], ['Paul', 41, null], ['Paul', null, null], ['Lou', null, 'Durand'], ['<b>x</b>', null, null]]); assert.equal(new Set(L.map(p => p.id)).size, 5, 'deux Paul sont deux personnes');
    const an = new Date().getFullYear(); assert.equal(F.ageOf(`12/05/${an - 9}`), 9); assert.equal(F.ageOf(`vers ${an - 40}`), 40); for (const x of ['', null, undefined, 'mai', '12/05']) assert.equal(F.ageOf(x), null);
});
t('🏃 Cour : la fiche écrite', () => {
    for (const game of JEUX) { const G = F.COUR[game], h = Z.Z.rulesHtml(fiche('cour'), cfg('cour', {game, text: 'complete'})), court = Z.Z.rulesHtml(fiche('cour'), cfg('cour', {game, kit: false, time: false})), esc = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;'); for (const x of [G.name, G.short, ...G.steps, ...G.more, G.kit, G.time]) assert.ok(h.includes(esc(x)), `${game} : ${x}`); for (const x of G.steps) assert.ok(court.includes(esc(x))); for (const x of [...G.more, G.kit, G.time]) assert.ok(!court.includes(esc(x)), `${game} : règle courte, sans matériel ni durée`); assert.ok(G.steps.length >= 3 && G.more.length >= 3); }
});
t('🏃 Cour : chaque réglage change quelque chose', () => {
    const {n, essayes} = compte('cour', [[{}, {game: JEUX.filter(k => k !== 'ber'), n: [15, 22], board: ['bleu', 'noir', 'mien'], c1: ['#123456'], c2: ['#123456'], shape: ['carre', 'rond'], fill: ['points', 'lignes', 'quadrille', 'uni'], around: ['points', 'hachures', 'lignes', 'quadrille'], pion: ['anneau'], text: ['complete'], kit: [false], time: [false], sign: [true]}], [{}, ALLURE, {coups: 0}], [{board: 'mien'}, {boardc: ['#123456']}], [{game: 'pri'}, {mark: ['num', 'rien']}, {noms: true}], [{game: 'ber', n: 15}, {c0: ['#123456']}], [{game: 'pou'}, {c3: ['#123456']}], [{game: 'coi', n: 20}, {c3: ['#123456']}], [{game: 'que'}, {c4: ['#123456']}]]);
    assert.deepEqual(oublies('cour', essayes, ['who', 'how', 'a0', 'a1', 'play']), [], 'les noms et les âges sont essayés plus haut ; la répétition du mouvement se voit dans la page'); return `${n} valeurs, ${vignettes('cour')}`;
});
console.log(`${ok} vérifications ✓`);
