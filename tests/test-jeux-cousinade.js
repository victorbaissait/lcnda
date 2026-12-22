#!/usr/bin/env node
'use strict';
/**
 * 🎲 Jeux de la cousinade : 📱 Le quiz de la cousinade sur les téléphones, 📖 Le dictionnaire des vieux mots, 🤥 Le tricheur.
 *     node tests/test-jeux-cousinade.js
 * 1. Le quiz (app-jeu-cousinade-moteur.js) : questions de l'arbre jamais sur un vivant, une fiche confidentielle ou « mémoire » ;
 *    « 📝 Mes questions » (format, erreurs) ; points ; mélange.
 * 2. Le dictionnaire : mots des glossaires (aide à la lecture, métiers anciens), table des définitions, votes, points, ordinateur.
 * 3. Le tricheur (app-jeu-cousinade-tricheur-moteur.js) : règles une par une (poser, « Menteur ! » juste ou faux, ramasser le tas,
 *    valeur libre, gagner) ; parties entières jouées par l'ordinateur à 3, 4, 5 et 6, à tous les niveaux : 52 cartes toujours là.
 * 4. La salle des téléphones (electron/jeu-cousinade-salle.js), avec plusieurs téléphones simulés : code, pseudo, réponses, votes,
 *    limites (codes faux, débit, taille, origine, hôte, type, joueurs), fermeture toute seule, aucune autre adresse servie.
 * 5. Les traductions des textes de ces fichiers (assets/i18n/src/jeux-cousinade.tsv) dans les 7 langues.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
global.window = globalThis;
require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/app-jeu-patience-regles.js');
require('../assets/js/app-jeu-cartes-regles.js');
require('../assets/js/app-jeu-cousinade-tricheur-moteur.js');
const M = require('../assets/js/app-jeu-cousinade-moteur.js');
const AIDE = require('../assets/js/app-aide-lecture.js');
const { JeuSalle, cleanStep, cleanText } = require('../electron/jeu-cousinade-salle.js');
const ROOT = path.join(__dirname, '..');
const L = window.LCNDA_JEUX_LOGIQUE, C = window.LCNDA_CARTES;

let ok = 0, ko = 0;
const fails = [];
async function t(name, fn) { try { await fn(); ok++; console.log('  ✓ ' + name); } catch (e) { ko++; fails.push(name); console.log('  ✗ ' + name + '\n    ' + String(e.stack || e).split('\n').slice(0, 4).join('\n    ')); } }

/* une petite famille fictive : des morts, un vivant, une fiche confidentielle, une fiche « mémoire » */
const pers = (id, first, last, g, by, dy, btown, job, extra = {}) => ({id, first, last, g, birth: by ? {date: {y: by, m: 3, d: 1}, place: btown} : null, death: dy ? {date: {y: dy, m: 5, d: 2}, place: btown} : null, job, ...extra});
const DATA = {
    persons: [
        pers(1, 'Jean', 'MAZAUD', 'm', 1850, 1920, 'Brive', 'Laboureur'), pers(2, 'Marie', 'LACOMBE', 'f', 1855, 1931, 'Tulle', 'Couturière'),
        pers(3, 'Pierre', 'MAZAUD', 'm', 1880, 1950, 'Brive', 'Charron'), pers(4, 'Louise', 'DURAND', 'f', 1884, 1960, 'Uzerche', 'Lingère'),
        pers(5, 'Paul', 'MAZAUD', 'm', 1910, 1985, 'Brive', 'Instituteur'), pers(6, 'Jeanne', 'VALOMBRE', 'f', 1913, 1999, 'Égletons', 'Sage-femme'),
        pers(7, 'Antoine', 'MAZAUD', 'm', 1883, 1916, 'Brive', 'Forgeron'), pers(8, 'Rose', 'MAZAUD', 'f', 1886, 1970, 'Brive', 'Fileuse'),
        pers(90, 'Vivantin', 'SECRETVIVANT', 'm', 1950, null, 'Paris', 'Ingénieur-vivant', {living: true}),
        pers(91, 'Cachée', 'CONFIDENTIELLE', 'f', 1870, 1940, 'Ville-secrète', 'Métier-secret', {priv: true}),
        pers(92, 'Mémoire', 'DEPORTEE', 'f', 1900, 1944, 'Ville-memoire', 'Métier-memoire', {mem: true}),
    ],
    families: [{id: 1, a: 1, b: 2, marr: null, c: [3, 7, 8, 91]}, {id: 2, a: 3, b: 4, c: [5]}, {id: 3, a: 5, b: 6, c: [90]}, {id: 4, a: 90, b: 92, c: []}],
};
const FORBIDDEN = /SECRETVIVANT|Vivantin|CONFIDENTIELLE|Cachée|DEPORTEE|Mémoire|Ville-secrète|Ville-memoire|Paris|Ingénieur-vivant|Métier-secret|Métier-memoire/;

(async () => {
    console.log('1. 📱 Le quiz');
    const people = L.pool(DATA, {scope: 'all'});
    await t('le pool ne garde ni vivant, ni confidentiel, ni « mémoire »', () => { assert.deepEqual(people.map(p => p.id).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]); });
    await t('400 questions de l’arbre (toutes les sortes, 40 graines) : jamais un vivant ni une fiche cachée', () => {
        let n = 0; const kinds = new Set();
        for (let s = 0; s < 40; s++) {
            const qs = M.quiz.questions(people, DATA.families, {n: 10, seed: 'g' + s});
            for (const q of qs) {
                n++; kinds.add(q.kind);
                const txt = [q.q, q.why, ...q.options].join(' | ');
                assert.ok(!FORBIDDEN.test(txt), 'fuite : ' + txt);
                assert.ok(q.options.length >= 2 && q.options.length <= 6, 'options');
                assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, 'bonne réponse');
                assert.equal(new Set(q.options).size, q.options.length, 'options en double : ' + txt);
            }
        }
        assert.ok(n >= 300, 'assez de questions : ' + n);
        ['dates', 'lieux', 'metiers', 'familles'].forEach(k => assert.ok(kinds.has(k), 'sorte ' + k));
    });
    await t('même graine = mêmes questions ; une seule sorte demandée', () => {
        assert.deepEqual(M.quiz.questions(people, DATA.families, {n: 8, seed: 'x'}), M.quiz.questions(people, DATA.families, {n: 8, seed: 'x'}));
        const qs = M.quiz.questions(people, DATA.families, {n: 6, seed: 'y', kinds: ['lieux']});
        assert.ok(qs.length && qs.every(q => q.kind === 'lieux'));
    });
    await t('« 📝 Mes questions » : lignes valides, erreurs claires, lignes vides et # ignorées', () => {
        const r = M.quiz.parseCustom('# un commentaire\nQui a fait le gâteau ? | Tante Rose | Oncle Paul | Mamie\n\nLa couleur de la 2 CV ? | Verte | Grise', 's');
        assert.equal(r.errors.length, 0); assert.equal(r.list.length, 2);
        assert.equal(r.list[0].options[r.list[0].answer], 'Tante Rose');
        assert.equal(r.list[1].options[r.list[1].answer], 'Verte');
        const bad = M.quiz.parseCustom('Sans réponse ?\nUne seule ? | oui\nTrop ? | a | b | c | d | e | f | g\nPareil ? | a | A', 's');
        assert.deepEqual(bad.errors.map(e => e.line), [1, 2, 3, 4]);
        assert.ok(M.quiz.parseCustom('<img src=x onerror=alert(1)> ? | <b>a</b> | b').list[0].q.includes('<img'), 'le texte reste brut : c’est l’écran qui l’échappe');
    });
    await t('points : 100 + rapidité, 0 si faux', () => {
        assert.equal(M.quiz.points(false, 100, 20000), 0);
        assert.equal(M.quiz.points(true, 0, 20000), 200);
        assert.equal(M.quiz.points(true, 20000, 20000), 100);
        assert.equal(M.quiz.points(true, 10000, 20000), 150);
        assert.equal(M.quiz.points(true, 99999, 0), 150);
    });
    await t('mélange : toutes les questions, seulement les miennes si demandé', () => {
        const a = [{q: 'a'}, {q: 'b'}, {q: 'c'}], b = [{q: 'x'}, {q: 'y'}];
        assert.deepEqual(M.quiz.mix(a, b, false, 's').map(x => x.q).sort(), ['a', 'b', 'c', 'x', 'y']);
        assert.deepEqual(M.quiz.mix(a, b, true, 's').map(x => x.q), ['x', 'y']);
    });
    await t('classement : ex aequo au même rang', () => {
        const r = M.rank([{name: 'A', score: 10}, {name: 'B', score: 30}, {name: 'C', score: 10}]);
        assert.deepEqual(r.map(x => [x.name, x.rank]), [['B', 1], ['A', 2], ['C', 2]]);
    });

    console.log('2. 📖 Le dictionnaire des vieux mots');
    const metiers = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/data/metiers-anciens.json'), 'utf8')).trades;
    const vieux = M.dico.words(AIDE, [], 'vieux'), tous = M.dico.words(AIDE, metiers, 'tous'), met = M.dico.words(AIDE, metiers, 'metiers');
    await t('des mots des glossaires existants (aide à la lecture, métiers anciens)', () => {
        assert.ok(vieux.length >= 50, 'vieux : ' + vieux.length); assert.ok(met.length >= 150, 'métiers : ' + met.length); assert.ok(tous.length >= vieux.length + 100);
        for (const w of tous) { assert.ok(w.w && w.d && w.d.length >= 8, JSON.stringify(w)); assert.ok(!w.d.toLowerCase().includes(w.w.toLowerCase()), 'mot transparent : ' + w.w); }
    });
    await t('tirage des mots : sans doublon, même graine = mêmes mots', () => {
        const a = M.dico.pickWords(vieux, 8, 's1'); assert.equal(a.length, 8); assert.equal(new Set(a.map(x => x.w)).size, 8);
        assert.deepEqual(a, M.dico.pickWords(vieux, 8, 's1'));
    });
    await t('table : la vraie mélangée aux fausses ; deux fausses pareilles réunies ; la vraie trouvée par un joueur', () => {
        const w = {w: 'brassier', d: 'ouvrier agricole qui loue ses bras à la journée', k: 'vieux'};
        const tab = M.dico.table(w, [{by: 'a', text: 'Un petit pain rond'}, {by: 'b', text: 'un petit pain rond.'}, {by: 'c', text: 'Ouvrier agricole qui loue ses bras à la journée'}, {by: 'd', text: 'Une corde de puits'}], 'seed');
        assert.equal(tab.defs.filter(d => d.truth).length, 1);
        assert.equal(tab.defs.length, 3, 'vraie + 2 fausses (la doublée réunie, celle de c = la vraie)');
        assert.deepEqual(tab.found, ['c']);
        assert.equal(tab.own.a, tab.own.b);
        assert.equal(tab.defs[tab.own.a].by.sort().join(), 'a,b');
        const votes = {a: tab.truth, b: tab.own.d, d: tab.own.a, c: tab.own.a};
        const r = M.dico.score(tab, votes);
        assert.equal(r.pts.a, 2 + 2, 'a : vraie trouvée + 2 votes pour sa définition (partagée avec b)');
        assert.equal(r.pts.b, 2, 'b : 2 votes pour la définition partagée');
        assert.equal(r.pts.c, 2, 'c a écrit la vraie : 2 points');
        assert.equal(r.pts.d, 1, 'd : un vote (b) pour sa définition');
        assert.equal(r.counts[tab.truth], 1);
    });
    await t('ordinateur : invente une définition (celle d’un autre mot), vote jamais pour la sienne', () => {
        const R = L.rng('ai');
        for (let k = 0; k < 40; k++) {
            const w = vieux[k % vieux.length];
            for (const lvl of ['facile', 'moyen', 'difficile']) {
                const f = M.dico.aiFake(w, tous, lvl, R, []); assert.ok(f && f.length > 3 && f !== w.d, 'fausse : ' + f);
                const v = M.dico.aiVote(5, 2, 1, lvl, R); assert.ok(Number.isInteger(v) && v >= 0 && v < 5 && v !== 1);
            }
        }
        let good = {facile: 0, difficile: 0}; const R2 = L.rng('v');
        for (let k = 0; k < 600; k++) for (const lvl of ['facile', 'difficile']) if (M.dico.aiVote(5, 2, 0, lvl, R2) === 2) good[lvl]++;
        assert.ok(good.difficile > good.facile, 'le difficile trouve plus souvent : ' + JSON.stringify(good));
    });

    console.log('3. 🤥 Le tricheur');
    const def = C.get('tricheur'), E = def.E;
    const total = st => st.hands.reduce((a, h) => a + h.length, 0) + st.pile.length;
    const mk = (n = 4, opts = {}, seed = 't') => C.create('tricheur', {n, levels: Array(n).fill('moyen'), seed, names: Array.from({length: n}, (_, i) => 'J' + i), opts});
    await t('dans la liste des jeux de cartes à plusieurs, de 3 à 6, avec plusieurs personnes', () => { assert.ok(def && def.players.join() === '3,4,5,6' && def.humans >= 2); });
    await t('la donne : 52 cartes réparties, valeur à annoncer As', () => {
        for (const n of [3, 4, 5, 6]) { const st = mk(n); assert.equal(total(st), 52); assert.ok(Math.max(...st.hands.map(h => h.length)) - Math.min(...st.hands.map(h => h.length)) <= 1); assert.equal(E.want(st), 1); assert.equal(st.phase, 'play'); }
    });
    await t('poser : 1 à 4 cartes de sa main seulement', () => {
        const st = mk(); const h = st.hands[st.turn];
        assert.equal(C.play(st, {t: 'play', cards: []}).ok, false);
        assert.equal(C.play(st, {t: 'play', cards: h.slice(0, 5).map(c => c.i)}).ok, false);
        const other = st.hands[(st.turn + 1) % 4][0].i;
        assert.equal(C.play(st, {t: 'play', cards: [other]}).ok, false);
        assert.equal(C.play(st, {t: 'play', cards: [h[0].i, h[1].i]}).ok, true);
        assert.equal(st.phase, 'doute'); assert.equal(st.pile.length, 2); assert.equal(total(st), 52);
    });
    await t('« Menteur ! » juste : le menteur ramasse le tas', () => {
        const st = mk(); const p = st.turn, h = st.hands[p];
        const lie = h.find(c => c.r !== 1); C.play(st, {t: 'play', cards: [lie.i]});
        const before = st.hands[p].length;
        const r = C.play(st, {t: 'liar', p: (p + 1) % 4});
        assert.ok(r.ok && r.lied); assert.equal(st.hands[p].length, before + 1); assert.equal(st.pile.length, 0);
        assert.equal(st.reveal.loser, p); assert.equal(total(st), 52);
        assert.equal(C.play(st, {t: 'liar', p}).ok, false, 'pas deux fois');
    });
    await t('« Menteur ! » faux : celui qui crie ramasse ; on ne se dénonce pas soi-même', () => {
        let st, seed = 0;
        do { st = mk(4, {}, 'v' + seed++); } while (!st.hands[st.turn].some(c => c.r === 1));
        const p = st.turn, ace = st.hands[p].find(c => c.r === 1);
        C.play(st, {t: 'play', cards: [ace.i]});
        assert.equal(C.play(st, {t: 'liar', p}).ok, false);
        const q = (p + 2) % 4, before = st.hands[q].length;
        const r = C.play(st, {t: 'liar', p: q});
        assert.ok(r.ok && !r.lied); assert.equal(st.hands[q].length, before + 1); assert.equal(st.reveal.loser, q);
        assert.equal(st.turn, (p + 1) % 4); assert.equal(E.want(st), 2, 'la valeur suivante : 2');
    });
    await t('personne ne crie : le suivant continue avec la valeur suivante (Roi → As)', () => {
        const st = mk(); const p = st.turn; st.rank = 13;
        C.play(st, {t: 'play', cards: [st.hands[p][0].i]}); C.play(st, {t: 'pass'});
        assert.equal(st.turn, (p + 1) % 4); assert.equal(E.want(st), 1); assert.equal(st.pile.length, 1);
    });
    await t('valeur libre : le premier d’un tas choisit, les suivants gardent', () => {
        const st = mk(4, {order: 'libre'}); const p = st.turn;
        assert.equal(E.want(st), null);
        assert.equal(C.play(st, {t: 'play', cards: [st.hands[p][0].i]}).ok, false, 'il faut annoncer une valeur');
        assert.equal(C.play(st, {t: 'play', cards: [st.hands[p][0].i], rank: 9}).ok, true);
        C.play(st, {t: 'pass'}); assert.equal(E.want(st), 9);
    });
    await t('gagner : poser ses dernières cartes, personne ne crie (ou crie à tort)', () => {
        const st = mk(3); const p = st.turn; const keep = st.hands[p].find(c => c.r === 1) || st.hands[p][0];
        st.hands[(p + 1) % 3].push(...st.hands[p].filter(c => c !== keep)); st.hands[p] = [keep]; st.rank = keep.r;
        C.play(st, {t: 'play', cards: [keep.i]}); const r = C.play(st, {t: 'pass'});
        assert.equal(r.won, p); assert.ok(st.over); assert.equal(st.winner, p); assert.equal(total(st), 52);
    });
    await t('deux manches gagnées sur trois', () => {
        const st = mk(3, {manches: 3}); assert.equal(E.goal(st), 2);
        const p = st.turn, keep = st.hands[p][0]; st.hands[(p + 1) % 3].push(...st.hands[p].slice(1)); st.hands[p] = [keep]; st.rank = keep.r;
        C.play(st, {t: 'play', cards: [keep.i]}); C.play(st, {t: 'pass'});
        assert.ok(!st.over); assert.equal(st.phase, 'end'); assert.ok(C.next(st)); assert.equal(st.manche, 2); assert.equal(total(st), 52); assert.equal(st.total[p], 1);
    });
    await t('240 parties entières (3 à 6 joueurs × 3 niveaux × 2 annonces × 10 graines) : toujours au bout, 52 cartes', () => {
        let games = 0, maxSteps = 0, lies = 0, liars = 0;
        for (const n of [3, 4, 5, 6]) for (const lvl of ['facile', 'moyen', 'difficile']) for (const order of ['suite', 'libre']) for (let s = 0; s < 10; s++) {
            const st = C.create('tricheur', {n, levels: Array(n).fill(lvl), seed: `${n}${lvl}${order}${s}`, names: [], opts: {order}});
            let steps = 0;
            while (!st.over && steps < 20000) {
                if (st.phase === 'end') { C.next(st); continue; }
                const a = C.ai(st); assert.ok(a, 'un coup'); const r = C.play(st, a); assert.ok(r.ok, JSON.stringify(a) + ' ' + r.msg);
                if (a.t === 'liar') { liars++; if (r.lied) lies++; }
                assert.equal(total(st), 52); steps++;
            }
            assert.ok(st.over, `partie finie ${n} ${lvl} ${order} ${s}`); games++; maxSteps = Math.max(maxSteps, steps);
        }
        assert.equal(games, 240); assert.ok(liars > 100 && lies > 0, `on crie « Menteur ! » (${liars}, dont ${lies} justes)`);
    });
    await t('l’ordinateur difficile gagne plus souvent que le facile', () => {
        let w = 0, N = 120;
        for (let s = 0; s < N; s++) {
            const st = C.create('tricheur', {n: 3, levels: s % 2 ? ['difficile', 'facile', 'facile'] : ['facile', 'difficile', 'facile'], seed: 'lv' + s, names: [], opts: {}});
            let k = 0; while (!st.over && k++ < 20000) { if (st.phase === 'end') { C.next(st); continue; } C.play(st, C.ai(st)); }
            if (st.winner === (s % 2 ? 0 : 1)) w++;
        }
        assert.ok(w / N > 0.36, 'difficile : ' + w + '/' + N);
    });
    await t('une personne parmi des ordinateurs : l’ordinateur décide seul, sans crier à la place de la personne', () => {
        const st = mk(4); const p = st.turn; C.play(st, {t: 'play', cards: [st.hands[p][0].i]});
        const mask = [true, true, true, true]; assert.equal(E.aiDoubter(st, L.rng('x'), mask), -1);
    });

    console.log('4. 📱 La salle des téléphones');
    let CUR = '192.168.1.31', clockAdd = 0;
    const salle = new JeuSalle({appRoot: ROOT, packaged: false, test: {bind: '127.0.0.1', address: {ip: '192.168.1.20', prefix: 24}, peer: () => CUR, clock: () => Date.now() + clockAdd}});
    const o = await salle.open({kind: 'quiz', title: 'La cousinade <b>MAZAUD</b>'});
    const port = salle.port, URL0 = o.url;
    const req = (method, p, {body, headers = {}, raw} = {}) => new Promise((resolve) => {
        const data = raw !== undefined ? raw : body !== undefined ? JSON.stringify(body) : null;
        const h = {Host: `192.168.1.20:${port}`, ...(method === 'POST' ? {Origin: URL0, 'Content-Type': 'application/json'} : {}), ...(data !== null ? {'Content-Length': Buffer.byteLength(data)} : {}), ...headers};
        Object.keys(h).forEach(k => { if (h[k] === null) delete h[k]; });
        const r = http.request({host: '127.0.0.1', port, method, path: p, headers: h, agent: false}, res => { const ch = []; res.on('data', c => ch.push(c)); res.on('end', () => { const txt = Buffer.concat(ch).toString('utf8'); let json = null; try { json = JSON.parse(txt); } catch (_) { /* page */ } resolve({status: res.statusCode, headers: res.headers, txt, json}); }); });
        r.on('error', e => resolve({status: 0, error: e.code || e.message}));
        if (data !== null) r.write(data); r.end();
    });
    const phones = [];
    const join = async (ip, pseudo, code = o.code) => { CUR = ip; const r = await req('POST', '/rejoindre', {body: {code, pseudo}}); if (r.json?.token) phones.push({ip, ...r.json}); return r; };
    const as = (ph, method, p, opt = {}) => { CUR = ph.ip; return req(method, p, {...opt, headers: {'x-jeu-joueur': ph.token, ...(opt.headers || {})}}); };
    await t('ouverte sur l’adresse de la maison, code à 4 chiffres', () => { assert.ok(o.ok); assert.match(o.code, /^\d{4}$/); assert.equal(URL0, `http://192.168.1.20:${port}`); });
    await t('la page : CSP stricte, aucun script en ligne, aucune donnée', async () => {
        const r = await req('GET', '/');
        assert.equal(r.status, 200); assert.match(r.headers['content-security-policy'], /default-src 'none'; script-src 'self'/);
        assert.ok(!/<script>(?!<)/.test(r.txt) && !/ on\w+=/.test(r.txt)); assert.ok(!r.txt.includes('MAZAUD'));
        for (const f of ['/f/telephone.js', '/f/telephone.css', '/f/i18n.js', '/f/langue.js']) assert.equal((await req('GET', f)).status, 200, f);
    });
    await t('rien d’autre n’est servi : ni l’app, ni l’API, ni la base, ni un fichier voisin', async () => {
        for (const p of ['/api.php?action=mode_simple_data', '/index.php', '/assets/js/app.js', '/data/genealogie.sqlite', '/f/../api.php', '/f/%2e%2e/api.php', '/assets/i18n/fr.json', '/assets/i18n/../../api.php', '//evil', '/f/telephone.js.map'])
            assert.ok([404, 400].includes((await req('GET', p)).status), p);
        assert.equal((await req('PUT', '/rejoindre', {body: {}})).status, 405);
        assert.equal((await req('DELETE', '/')).status, 405);
    });
    await t('hors du réseau de la maison : coupé net ; mauvais nom d’hôte : refusé', async () => {
        CUR = '8.8.8.8'; assert.equal((await req('GET', '/')).status, 0);
        CUR = '10.0.0.5'; assert.equal((await req('GET', '/')).status, 0);
        CUR = '192.168.1.31'; assert.equal((await req('GET', '/', {headers: {Host: 'evil.example'}})).status, 421);
    });
    await t('une autre page ne peut ni lire ni écrire (Origin, Referer, type, taille)', async () => {
        CUR = '192.168.1.31';
        assert.equal((await req('GET', '/etat', {headers: {Origin: 'http://evil.example'}})).status, 403);
        assert.equal((await req('GET', '/etat', {headers: {Referer: 'http://evil.example/x'}})).status, 403);
        assert.equal((await req('POST', '/rejoindre', {body: {code: o.code, pseudo: 'x'}, headers: {Origin: 'http://evil.example'}})).status, 403);
        assert.equal((await req('POST', '/rejoindre', {body: {code: o.code, pseudo: 'x'}, headers: {Origin: null}})).status, 403);
        assert.equal((await req('POST', '/rejoindre', {raw: 'code=1&pseudo=x', headers: {'Content-Type': 'application/x-www-form-urlencoded'}})).status, 415);
        assert.equal((await req('POST', '/rejoindre', {raw: 'x'.repeat(3000)})).status, 413);
        assert.equal((await req('POST', '/rejoindre', {raw: '[1,2]'})).status, 400);
        assert.equal(salle.players.size, 0);
    });
    await t('cinq téléphones entrent avec le code et un pseudo (nettoyé, doublon numéroté)', async () => {
        assert.equal((await join('192.168.1.31', 'Mamie Rose')).status, 200);
        assert.equal((await join('192.168.1.32', 'Paul <script>')).status, 200);
        assert.equal((await join('192.168.1.33', 'Mamie Rose')).json.pseudo, 'Mamie Rose 2');
        assert.equal((await join('192.168.1.34', 'Zoé\u0000\u202e')).status, 200);
        assert.equal((await join('192.168.1.35', '   ')).status, 400);
        assert.equal((await join('192.168.1.35', 'Lucas')).status, 200);
        assert.equal(phones.length, 5); assert.equal(salle.hostState().players.length, 5);
        assert.ok(!/[\u0000-\u001f\u202e]/.test(phones[3].pseudo));
        const st = salle.hostState(); assert.ok(st.players.every(p => /^[a-f0-9]{16}$/.test(p.id)));
        assert.ok(!JSON.stringify(st).includes(phones[0].token), 'le jeton n’est gardé que sous forme d’empreinte');
    });
    await t('un faux jeton n’est personne ; sans jeton on ne voit que « ouverte »', async () => {
        CUR = '192.168.1.31';
        const r = await req('GET', '/etat'); assert.deepEqual(Object.keys(r.json).sort(), ['joined', 'kind', 'open', 'title']);
        assert.equal((await req('GET', '/etat', {headers: {'x-jeu-joueur': 'a'.repeat(43)}})).json.joined, false);
        assert.equal((await req('POST', '/reponse', {body: {step: 1, value: 0}, headers: {'x-jeu-joueur': 'a'.repeat(43)}})).status, 401);
    });
    await t('une question : chacun répond une fois, réponse hors liste refusée, chacun ne voit que sa réponse', async () => {
        salle.setStep({id: 5, kind: 'choix', prompt: 'En quelle année est né Jean MAZAUD ?', choices: ['1850', '1852', '1849', '1860'], ends: 20, answer: 0});
        const e = await as(phones[0], 'GET', '/etat'); assert.equal(e.json.step.kind, 'choix'); assert.equal(e.json.step.answer, -1, 'la bonne réponse n’est pas envoyée avant la fin');
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 5, value: 0}})).status, 200);
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 5, value: 1}})).status, 409);
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 5, value: 9}})).status, 400);
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 5, value: '1'}})).status, 400);
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 4, value: 1}})).status, 409);
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 5, value: 2}})).status, 200);
        const s = salle.hostState(); assert.equal(Object.keys(s.answers).length, 2); assert.equal(s.answers[phones[0].id].v, 0);
        const e2 = await as(phones[2], 'GET', '/etat'); assert.ok(!JSON.stringify(e2.json).includes('"answers"')); assert.equal(e2.json.me.answered, false);
    });
    await t('après la fin du compte à rebours : trop tard', async () => {
        clockAdd = 25000; assert.equal((await as(phones[2], 'POST', '/reponse', {body: {step: 5, value: 0}})).status, 409); clockAdd = 0;
    });
    await t('le résultat : la bonne réponse, les points et le rang de chacun', async () => {
        salle.setStep({id: 6, kind: 'resultat', prompt: 'q', choices: ['1850', '1852'], answer: 0, feedback: {[phones[0].id]: {ok: true, pts: 180, score: 180, rank: 1}}, board: [{pseudo: 'Mamie Rose', score: 180}]});
        const e = await as(phones[0], 'GET', '/etat'); assert.equal(e.json.step.answer, 0); assert.equal(e.json.me.score, 180); assert.equal(e.json.me.feedback.rank, 1);
        const e1 = await as(phones[1], 'GET', '/etat'); assert.equal(e1.json.me.feedback, null);
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 6, value: 0}})).status, 409);
    });
    await t('le dictionnaire : définitions écrites (nettoyées, 150 caractères), vote jamais pour la sienne', async () => {
        salle.setStep({id: 7, kind: 'texte', prompt: 'brassier', ends: 90});
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 7, value: '  un <b>petit</b>\u0007 pain   rond '}})).status, 200);
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 7, value: 'Une corde de puits'}})).status, 200, 'on peut remplacer sa définition');
        assert.equal((await as(phones[1], 'POST', '/reponse', {body: {step: 7, value: 'x'.repeat(400)}})).status, 200);
        assert.equal((await as(phones[2], 'POST', '/reponse', {body: {step: 7, value: ''}})).status, 400);
        const a = salle.hostState().answers; assert.equal(a[phones[0].id].v, 'Une corde de puits'); assert.equal(a[phones[1].id].v.length, 150);
        salle.setStep({id: 8, kind: 'vote', prompt: 'brassier', choices: ['A', 'B', 'C'], own: {[phones[0].id]: 1}, ends: 60});
        assert.equal((await as(phones[0], 'GET', '/etat')).json.step.own, 1);
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 8, value: 1}})).status, 400);
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 8, value: 2}})).status, 200);
        assert.equal((await as(phones[0], 'POST', '/reponse', {body: {step: 8, value: 0}})).status, 200, 'on peut changer son vote');
    });
    await t('cleanStep : textes coupés, sortes inconnues, choix et feedback limités', () => {
        const s = cleanStep({id: 3, kind: 'pirate', prompt: 'x'.repeat(900), choices: Array(40).fill('y'.repeat(500)), own: {zz: 1, ['a'.repeat(16)]: 99}, feedback: {'<x>': {}}, ends: 99999});
        assert.equal(s.kind, 'attente'); assert.ok(s.prompt.length <= 300); assert.ok(s.choices.length <= 12 && s.choices.every(c => c.length <= 200));
        assert.deepEqual(s.own, {}); assert.deepEqual(s.feedback, {}); assert.ok(s.ends <= 600);
        assert.ok(!/[\u0000-\u001f\u202e]/.test(cleanText('a\u0000b\u202ec  d', 10)) && cleanText('a\u0000b\u202ec  d', 10).length <= 10);
    });
    await t('un joueur quitte ; l’écran peut retirer un joueur', async () => {
        assert.equal((await as(phones[4], 'POST', '/quitter', {body: {}})).status, 200);
        assert.equal(salle.hostState().players.length, 4);
        salle.kick(phones[3].id); assert.equal((await as(phones[3], 'GET', '/etat')).json.joined, false);
    });
    await t('6 téléphones au plus par adresse', async () => {
        for (let k = 0; k < 6; k++) await join('192.168.1.40', 'Même ' + k);
        assert.equal((await join('192.168.1.40', 'Septième')).json.error, 'adresse');
    });
    await t('codes faux : 5 par adresse puis 5 min d’attente', async () => {
        const wrong = o.code === '0000' ? '1111' : '0000';
        for (let k = 0; k < 5; k++) assert.equal((await join('192.168.1.50', 'X', wrong)).status, 403);
        const r = await join('192.168.1.50', 'X'); assert.equal(r.status, 429); assert.equal(r.json.error, 'pause');
        clockAdd = 5 * 60 * 1000 + 1000; salle.hostState(); assert.equal((await join('192.168.1.50', 'Patient')).status, 200); clockAdd = 0; salle.hostState();
    });
    await t('débit limité par adresse (429)', async () => {
        CUR = '192.168.1.60'; let last = 0; for (let k = 0; k < 45; k++) last = (await req('GET', '/etat')).status;
        assert.equal(last, 429);
    });
    await t('30 joueurs au plus', async () => {
        for (let k = 0; salle.players.size < 30 && k < 60; k++) await join(`192.168.1.${100 + Math.floor(k / 5)}`, 'P' + k);
        assert.equal(salle.players.size, 30); assert.equal((await join('192.168.1.200', 'Trop')).json.error, 'pleine');
    });
    await t('elle se ferme toute seule : l’écran ne la demande plus (90 s)', async () => {
        clockAdd = 95 * 1000; await new Promise(r => setTimeout(r, 450)); clockAdd = 0;
        assert.equal(salle.isOn, false); assert.equal(salle.closedReason, 'ecran'); assert.equal(salle.players.size, 0, 'tout est oublié');
        CUR = '192.168.1.31'; assert.equal((await req('GET', '/')).status, 0);
    });
    await t('rouverte : nouveau code, 60 codes faux en tout → fermée', async () => {
        const o2 = await salle.open({kind: 'dico'}); assert.ok(o2.ok); const url = o2.url, p2 = salle.port;
        const wrong = o2.code === '0000' ? '1111' : '0000';
        const post = (ip) => new Promise(res => { const d = JSON.stringify({code: wrong, pseudo: 'x'}); CUR = ip; const r = http.request({host: '127.0.0.1', port: p2, method: 'POST', path: '/rejoindre', agent: false, headers: {Host: `192.168.1.20:${p2}`, Origin: url, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d)}}, x => { x.resume(); x.on('end', () => res(x.statusCode)); }); r.on('error', () => res(0)); r.end(d); });
        for (let k = 0; k < 60 && salle.isOn; k++) await post(`192.168.1.${10 + Math.floor(k / 5)}`);
        await new Promise(r => setTimeout(r, 50));
        assert.equal(salle.isOn, false); assert.equal(salle.closedReason, 'essais');
    });
    await t('30 min sans question nouvelle, et 4 h au plus : fermée', async () => {
        await salle.open({kind: 'quiz'}); clockAdd = 31 * 60 * 1000; salle.hostSeen = Date.now() + clockAdd; await new Promise(r => setTimeout(r, 450));
        assert.equal(salle.closedReason, 'inactive'); clockAdd = 0;
        await salle.close();
    });
    await t('sans appRoot ni adresse de la maison : refus propre', async () => {
        const s2 = new JeuSalle({packaged: true, test: {bind: '127.0.0.1', address: {ip: '192.168.1.20'}}});
        s2.interfaces = () => ({lo: [{address: '127.0.0.1', family: 'IPv4', internal: true, netmask: '255.0.0.0'}]});
        const r = await s2.open({kind: 'quiz'}); assert.equal(r.ok, false); assert.equal(r.error, 'noprivate');
    });

    console.log('5. Traductions');
    await t('chaque texte des fichiers de la cousinade traduit dans les 7 langues', () => {
        const tsv = fs.readFileSync(path.join(ROOT, 'assets/i18n/src/jeux-cousinade.tsv'), 'utf8').split('\n');
        assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const have = new Map(tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).map(l => { const c = l.split(' ¦ '); return [c[0], c]; }));
        const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/i18n/en.json'), 'utf8'));
        const enKeys = new Set(Object.keys(en.strings || en));
        const files = ['assets/js/app-jeu-cousinade.js', 'assets/js/app-jeu-cousinade-moteur.js', 'assets/js/app-jeu-cousinade-tricheur.js', 'assets/js/app-jeu-cousinade-tricheur-moteur.js', 'assets/js/app-jeu-cousinade-telephone.js'];
        const miss = [];
        for (const f of files) {
            const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
            for (const m of src.matchAll(/\b(?:i18n|t)\('((?:[^'\\]|\\.)+)'/g)) { const s = m[1].replace(/\\'/g, "'"); if (!have.has(s) && !enKeys.has(s)) miss.push(f + ' : ' + s); }
        }
        for (const [fr, c] of have) assert.equal(c.length, 8, 'colonnes : ' + fr);
        assert.deepEqual(miss, [], miss.join('\n'));
    });

    console.log(`\n${ok} ✓  ${ko} ✗`);
    if (ko) { console.log('Échecs : ' + fails.join(' · ')); process.exit(1); }
    process.exit(0);
})();
