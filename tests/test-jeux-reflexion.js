'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 jeux de réflexion de la page Jeu : 🔢 2048 des générations, 💧 démineur des archives humides, 🀄 mahjong des ancêtres,
 * ⚫ reversi, ⚪ go sur petit plateau.
 *     node tests/test-jeux-reflexion.js          (SHOTS=dossier pour garder des captures)
 * 1. Les moteurs sans écran (require) : 2048 (glisser, fusions sans double fusion, apparition, fin, but, hasard à graine, conseil) ;
 *    démineur (premier clic sûr et zone ouverte, chiffres, étiquettes et « ? », ouverture par un chiffre, gagné, perdu) ;
 *    mahjong (dispositions, tuile libre, donne et mélange toujours faisables, conseil) ; reversi (perft de référence, retournements,
 *    passe, fin, ordinateur difficile plus fort que le facile et rapide) ; go (captures, suicide, ko, passe, décompte par territoire,
 *    ordinateur qui joue légal et prend une pierre en atari).
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 5 jeux dans « Jeu ▾ », une partie de chacun
 *    (clavier, souris, clic droit, ordinateur qui répond, ↶, 💡, règles, record), noms de la lignée directe (jamais un vivant),
 *    partie gardée et reprise, aucun POST, 390 px clair et sombre sans débordement, anglais, kiosque, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const T = require('../assets/js/app-jeu-2048-moteur.js');
const D = require('../assets/js/app-jeu-demineur-moteur.js');
const M = require('../assets/js/app-jeu-mahjong-moteur.js');
const R = require('../assets/js/app-jeu-reversi-moteur.js');
const G = require('../assets/js/app-jeu-go-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

(async () => {
    console.log('🔢 2048 des générations (moteur)');
    await t('une ligne glisse et fusionne une seule fois par tuile ; les points = la valeur de la nouvelle tuile', () => {
        assert.deepEqual(T.slide([1, 1, 2, 0]).out, [2, 2, 0, 0]);
        assert.equal(T.slide([1, 1, 2, 0]).gained, 4);
        assert.deepEqual(T.slide([1, 1, 1, 1]).out, [2, 2, 0, 0], 'deux fusions, pas une fusion en chaîne');
        assert.deepEqual(T.slide([0, 3, 0, 3]).out, [4, 0, 0, 0]);
        assert.deepEqual(T.slide([2, 1, 1, 0]).out, [2, 2, 0, 0]);
        assert.deepEqual(T.slide([1, 2, 3, 4]).out, [1, 2, 3, 4]);
        assert.equal(T.value(11), 2048);
    });
    await t('un coup dans les 4 directions ; rien ne bouge → pas de nouvelle tuile ; but atteint ; fin de partie', () => {
        const s = {n: 4, cells: [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], score: 0, moves: 0, top: 1, won: false, target: 11};
        const r = T.move(s, 'left', L.rng('a')); assert.ok(r.moved); assert.equal(s.cells[0], 2); assert.equal(s.score, 4); assert.equal(s.cells.filter(Boolean).length, 2, 'une tuile fusionnée + une nouvelle');
        const u = {n: 4, cells: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], score: 0, moves: 0, top: 1, won: false, target: 11};
        assert.equal(T.move(u, 'left', L.rng('b')).moved, false); assert.equal(u.cells.filter(Boolean).length, 1);
        assert.ok(T.move(u, 'down', L.rng('c')).moved); assert.equal(u.cells[12], 1);
        const w = {n: 4, cells: [10, 10, 0, 0, ...Array(12).fill(0)], score: 0, moves: 0, top: 10, won: false, target: 11};
        const rw = T.move(w, 'right', L.rng('d')); assert.equal(rw.won, true); assert.equal(w.top, 11); assert.equal(w.cells[3], 11);
        const full = {n: 4, cells: [1, 2, 1, 2, 2, 1, 2, 1, 1, 2, 1, 2, 2, 1, 2, 1], score: 0, moves: 0, top: 2, won: false, target: 11};
        assert.equal(T.canMove(full), false); assert.deepEqual(T.validDirs(full), []);
    });
    await t('même graine = même partie ; grilles 4 à 6 ; le conseil mène loin (au moins la tuile 128)', () => {
        const a = T.create(4, L.rng('x')), b = T.create(4, L.rng('x')); assert.deepEqual(a.cells, b.cells); assert.equal(a.cells.filter(Boolean).length, 2);
        assert.equal(T.create(6, L.rng('y')).cells.length, 36);
        const s = T.create(4, L.rng('z')); let k = 0;
        while (T.canMove(s) && k < 3000) { const d = T.bestDir(s); assert.ok(d); T.move(s, d, L.rng('z' + k)); k++; }
        assert.ok(s.top >= 7, `la plus haute tuile : ${T.value(s.top)}`);
    });

    console.log('💧 Démineur des archives (moteur)');
    await t('premier clic toujours sûr, et sa zone aussi (100 salles) ; le bon nombre de taches ; les chiffres', () => {
        for (let k = 0; k < 100; k++) {
            const s = D.create(9, 9, 10), c = (k * 7) % 81; D.reveal(s, c, L.rng('m' + k));
            assert.equal(s.state === 'lost', false); assert.equal(s.mines.reduce((a, b) => a + b, 0), 10);
            assert.ok([c, ...D.neighbors(s, c)].every(i => !s.mines[i]), 'la zone du premier clic est sèche');
            assert.equal(D.count(s, c), 0); assert.ok(s.opened >= D.neighbors(s, c).length + 1, 'un 0 ouvre ses voisines');
        }
        const s = D.create(5, 5, 1); s.mines = Array(25).fill(0); s.mines[12] = 1; s.state = 'play';
        assert.equal(D.count(s, 6), 1); assert.equal(D.count(s, 0), 0);
        assert.deepEqual(D.clean(2, 99, 9999), {r: 5, c: 30, m: 141});
        assert.deepEqual(D.LEVELS.difficile, {r: 16, c: 30, m: 99});
    });
    await t('étiquette, « ? », ouverture par un chiffre, gagné (étiquettes posées), perdu', () => {
        const s = D.create(5, 5, 1); s.mines = Array(25).fill(0); s.mines[0] = 1; s.state = 'play';
        assert.equal(D.flag(s, 0), true); assert.equal(s.flag[0], 1); assert.equal(D.flagsLeft(s), 0); D.flag(s, 0); assert.equal(s.flag[0], 0);
        D.flag(s, 0, true); D.flag(s, 0, true); assert.equal(s.flag[0], 2, '« ? »'); D.flag(s, 0, true); assert.equal(s.flag[0], 0);
        assert.equal(D.reveal(s, 6).opened.length, 1, 'le 1 ne s’étend pas'); D.flag(s, 0);
        assert.equal(D.reveal(s, 0).ok, false, 'une boîte étiquetée ne s’ouvre pas');
        const r = D.chord(s, 6); assert.ok(r.ok); assert.equal(s.state, 'won'); assert.equal(s.flag[0], 1);
        const l = D.create(5, 5, 1); l.mines = Array(25).fill(0); l.mines[24] = 1; l.state = 'play';
        const b = D.reveal(l, 24); assert.equal(b.boom, true); assert.equal(l.state, 'lost'); assert.equal(D.reveal(l, 0).ok, false);
        const h = D.create(9, 9, 10); D.reveal(h, 40, L.rng('h')); for (let k = 0; k < 30 && h.state === 'play'; k++) { const i = D.safeHint(h); assert.equal(h.mines[i], 0, 'le conseil est sec'); D.reveal(h, i); }
        assert.equal(h.state, 'won', 'en suivant les conseils, on gagne');
    });

    console.log('🀄 Mahjong des ancêtres (moteur)');
    await t('les 3 dispositions : nombre pair de tuiles, aucune case en double ; la tuile libre', () => {
        assert.deepEqual(Object.keys(M.LAYOUTS).map(k => M.layout(k).length), [92, 56, 66]);
        for (const k of Object.keys(M.LAYOUTS)) { const l = M.layout(k); assert.equal(new Set(l.map(p => `${p.x},${p.y},${p.z}`)).size, l.length); }
        const row = [{x: 0, y: 0, z: 0}, {x: 2, y: 0, z: 0}, {x: 4, y: 0, z: 0}, {x: 1, y: 1, z: 1}], al = [true, true, true, false];
        assert.deepEqual([0, 1, 2].map(i => M.isFree(row, al, i)), [true, false, true], 'au milieu : bloquée des deux côtés');
        al[3] = true; assert.equal(M.isFree(row, al, 0), false, 'une tuile posée dessus (à moitié) la bloque'); assert.equal(M.isFree(row, al, 2), true);
    });
    await t('la donne est toujours faisable (la solution de la construction se joue jusqu’au bout) ; faces par paires ; conseil', () => {
        for (const k of Object.keys(M.LAYOUTS)) for (let n = 0; n < 8; n++) {
            const s = M.create(k, 12 + n, L.rng(k + n)), cnt = new Map();
            s.tiles.forEach(x => cnt.set(x.f, (cnt.get(x.f) || 0) + 1)); assert.ok([...cnt.values()].every(v => v % 2 === 0), 'chaque face un nombre pair de fois');
            const h = M.hint(s); assert.ok(h && M.canPair(s, h[0], h[1]));
            for (const [a, b] of s.solution) assert.ok(M.pair(s, a, b), `${k} : la paire ${a}-${b} se retire`);
            assert.equal(M.left(s), 0);
        }
    });
    await t('🔀 mélanger au milieu de la partie garde une suite gagnante ; ↶ du mélange', () => {
        const s = M.create('tortue', 23, L.rng('mel')); s.solution.slice(0, 15).forEach(([a, b]) => M.pair(s, a, b));
        const before = s.tiles.map(x => x.f), back = M.reshuffle(s, L.rng('mel2')); assert.ok(back); assert.deepEqual(back.faces, before);
        assert.notDeepEqual(s.tiles.map(x => x.f), before);
        for (const [a, b] of s.solution) assert.ok(M.pair(s, a, b));
        assert.equal(M.left(s), 0);
    });

    console.log('⚫ Reversi (moteur)');
    await t('perft de référence (4, 12, 56, 244, 1 396, 8 200) ; 4 coups au départ', () => {
        const perft = (s, d) => { if (!d) return 1; const ms = R.legal(s); if (!ms.length) { if (!R.legal(s, 2 - s.turn).length) return 1; const u = R.clone(s); R.play(u, -1); return perft(u, d - 1); } return ms.reduce((n, m) => { const u = R.clone(s); R.play(u, m); return n + perft(u, d - 1); }, 0); };
        assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => perft(R.create(), d)), [4, 12, 56, 244, 1396, 8200]);
        assert.deepEqual(R.legal(R.create()).map(R.name), ['d3', 'c4', 'f5', 'e6']);
    });
    await t('retournements dans plusieurs directions, passe obligée, fin et vainqueur', () => {
        const s = R.create(); const f = R.play(s, 19); assert.deepEqual(f, [27]); assert.deepEqual(R.count(s), [4, 1]); assert.equal(s.turn, 1);
        assert.equal(R.play(s, 0), null, 'un coup qui ne retourne rien est refusé');
        const m = {b: Array(64).fill(0), turn: 0, passes: 0}; m.b[0] = 1; m.b[1] = 2; m.b[8] = 2; m.b[9] = 2; m.b[18] = 0;
        m.b[2] = 0; m.b[16] = 0; m.b[10] = 0; // noir en 0 : il peut prendre en 2, 16 et 18
        assert.deepEqual(R.legal(m).sort((a, b) => a - b), [2, 16, 18]);
        const p = {b: Array(64).fill(0), turn: 0, passes: 0}; p.b[0] = 2; p.b[1] = 1; // noir ne peut rien ; blanc peut en 2
        const st = R.status(p); assert.equal(st.mustPass, true); assert.equal(R.play(p, 0 + 2), null); assert.deepEqual(R.play(p, -1), []); assert.equal(p.turn, 1);
        R.play(p, 2); const end = R.status(p); assert.equal(end.over, true); assert.equal(end.winner, 1); assert.deepEqual(end.score, [0, 3]);
    });
    await t('l’ordinateur : toujours légal, difficile bat facile, répond vite', () => {
        let wins = 0;
        for (let k = 0; k < 4; k++) {
            const s = R.create(); let guard = 0;
            while (!R.status(s).over && guard++ < 130) {
                const lvl = s.turn === k % 2 ? 'difficile' : 'facile', t0 = Date.now(), r = R.bestMove(s, {level: lvl, ms: 150, rand: L.rng(`r${k}:${guard}`)});
                assert.ok(Date.now() - t0 < 1500); if (r.move >= 0) assert.ok(R.legal(s).includes(r.move)); assert.notEqual(R.play(s, r.move), null);
            }
            if (R.status(s).winner === k % 2) wins++;
        }
        assert.ok(wins >= 3, `${wins} / 4`);
        const c = {b: Array(64).fill(0), turn: 0, passes: 0}; c.b[9] = 2; c.b[18] = 1; c.b[27] = 1; c.b[10] = 2; // prendre le coin a1
        assert.equal(R.bestMove(c, {level: 'moyen', rand: () => 0}).move, 0, 'le coin');
        c.b[11] = 1; assert.equal(R.bestMove(c, {level: 'moyen', rand: () => 0}).move, 8, 'mieux que le coin : tout prendre d’un coup');
    });

    console.log('⚪ Go (moteur)');
    const at = (s, name) => { const c = 'ABCDEFGHJKLMNOPQRST'.indexOf(name[0]), r = s.n - Number(name.slice(1)); return r * s.n + c; };
    const seq = (n, list) => { const s = G.create(n); for (const x of list) { const r = G.play(s, x === 'pass' ? -1 : at(s, x)); assert.ok(r, `coup ${x}`); } return s; };
    await t('captures (une pierre, un groupe au bord), prisonniers ; suicide interdit sauf s’il prend', () => {
        const s = seq(9, ['E5', 'E6', 'pass', 'D5', 'pass', 'F5', 'pass', 'E4']);
        assert.equal(s.b[at(s, 'E5')], 0, 'la pierre noire est prise'); assert.equal(s.caps[2], 1);
        const e = seq(9, ['A1', 'A2', 'B1', 'B2', 'pass', 'C1']); assert.equal(e.b[at(e, 'A1')] + e.b[at(e, 'B1')], 0); assert.equal(e.caps[2], 2);
        const su = seq(9, ['pass', 'A2', 'pass', 'B1']); assert.equal(G.isLegal(su, at(su, 'A1')), false, 'suicide');
        const cap = seq(9, ['B1', 'A2', 'pass', 'B2', 'pass', 'C1']); assert.equal(G.isLegal(cap, at(cap, 'A1')), false, 'noir en A1 se prendrait lui-même');
        // blanc en A1 n'a aucune liberté… mais il prend B1 (qui n'avait plus que A1) : permis
        const sc = seq(9, ['B1', 'A2', 'pass', 'B2', 'pass', 'C1', 'pass']); assert.equal(G.isLegal(sc, at(sc, 'A1')), true, 'pas un suicide : il prend'); G.play(sc, at(sc, 'A1')); assert.equal(sc.b[at(sc, 'B1')], 0);
    });
    await t('ko : la reprise immédiate est interdite, permise après un coup ailleurs', () => {
        const s = seq(9, ['D5', 'E5', 'C4', 'F4', 'D3', 'E3', 'pass', 'D4', 'E4']); // noir en E4 prend D4
        assert.equal(s.b[at(s, 'D4')], 0); assert.equal(s.ko, at(s, 'D4'));
        assert.equal(G.isLegal(s, at(s, 'D4')), false, 'ko'); assert.equal(G.play(s, at(s, 'D4')), null);
        G.play(s, at(s, 'J9')); G.play(s, at(s, 'J1')); assert.equal(G.isLegal(s, at(s, 'D4')), true, 'après un échange ailleurs');
    });
    await t('deux « passe » finissent la partie ; décompte par territoire avec pierres mortes et komi', () => {
        const s = G.create(9); for (let r = 0; r < 9; r++) { s.b[r * 9 + 3] = 1; s.b[r * 9 + 5] = 2; } // un mur noir col D, blanc col F
        s.b[at(s, 'B5')] = 2; // une pierre blanche morte chez noir
        G.play(s, -1); G.play(s, -1); assert.equal(G.over(s), true);
        const a = G.score(s, [], 6.5); assert.equal(a.territory[1], 0, 'la pierre blanche gâche le territoire noir'); assert.equal(a.territory[2], 27);
        const b = G.score(s, [at(s, 'B5')], 6.5); assert.deepEqual([b.territory[1], b.prisoners[2] + b.prisoners[1], b.territory[2]], [27, 1, 27]);
        assert.equal(b.total[1], 28); assert.equal(b.total[2], 33.5); assert.equal(b.winner, 2); assert.equal(b.margin, 5.5);
        assert.ok(G.guessDead(s).includes(at(s, 'B5')), 'la pierre seule chez noir est proposée comme morte');
    });
    await t('l’ordinateur : coups légaux jusqu’à la fin (9 × 9 et 13 × 13), prend une pierre en atari, sauve la sienne', () => {
        for (const n of [9, 13]) {
            const s = G.create(n); let k = 0;
            while (!G.over(s) && k < n * n * 2) { const m = G.bestMove(s, {level: ['facile', 'moyen', 'difficile'][k % 3], rand: L.rng(`go${n}:${k}`)}).move; assert.ok(m === -1 || G.isLegal(s, m)); G.play(s, m); k++; }
            assert.ok(G.over(s), `${n} × ${n} : la partie finit (${k} coups)`);
        }
        const a = seq(9, ['E5', 'E6', 'pass', 'D5', 'pass', 'F5']); // noir en atari, à blanc : il prend en E4
        assert.equal(G.bestMove(G.clone(a), {level: 'moyen', rand: () => 0.5}).move === at(a, 'E4') || a.turn === 1, true);
        a.turn = 2; assert.equal(G.bestMove(a, {level: 'moyen', rand: () => 0.5}).move, at(a, 'E4'), 'blanc prend');
        const sv = seq(9, ['E5', 'E6', 'pass', 'D5', 'pass', 'F5']); sv.turn = 1; assert.equal(G.bestMove(sv, {level: 'moyen', rand: () => 0.5}).move, at(sv, 'E4'), 'noir se sauve');
    });

    await browserPart();
    console.log(failures ? `\n${failures} échec(s)` : '\nTout est bon.');
    process.exit(failures ? 1 : 0);
})();

/* ═════ 2. Navigateur ═════ */
async function browserPart() {
    console.log('Navigateur');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-reflexion-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
for ($i = 0; $i < 40; $i++) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Ancêtre' . $i, 'Famille' . $i, $i % 2 ? 'female' : 'male', 'deceased']);
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Vivant','Toujours','male','living')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Cachée','Secrète','female','deceased',1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['j2048', 'demineur', 'mahjong', 'reversi', 'go'];
    // la lignée directe : la personne n° k a le Sosa k (1 à 40) ; le vivant (n° 41) a le Sosa 64 (génération 7 côté père), la fiche cachée le 128
    const SOSA = Object.fromEntries([...Array.from({length: 40}, (_, i) => [String(i + 1), i + 1]), ['41', 64], ['42', 128]]);
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(m => { try { localStorage.setItem('genealogie-sosa-map', JSON.stringify(m)); localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, SOSA);
        const page = await ctx.newPage();
        const errors = [], posts = []; let watch = false;
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => {
            if (!watch || /^(GET|HEAD)$/.test(q.method())) return;
            let keys = []; try { const b = JSON.parse(q.postData() || '{}'); keys = [...Object.keys(b.set || {}), ...(b.remove || [])]; } catch (_) {}
            if (/action=save_settings/.test(q.url()) && keys.length && !keys.some(k => /jeux/.test(k))) return;
            posts.push(q.method() + ' ' + q.url() + ' ' + keys.join(','));
        });
        await page.goto(base);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        // la carte des Sosa est recalculée au démarrage (sans personne de départ, elle est vide) : on la pose ensuite
        await page.evaluate(m => localStorage.setItem('genealogie-sosa-map', JSON.stringify(m)), SOSA);
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const setup = async key => {
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
        };
        const startGame = async key => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(); assert.equal(g.kind, key); return g; };
        const rules = async re => { await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), re); await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };

        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'echecs', 'yams', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🔢 2048 : les tuiles portent les prénoms de la lignée paternelle (jamais le vivant), flèches, ↶, conseil, règles, reprise', async () => {
            await setup('j2048');
            const g0 = await startGame('j2048'); watch = true;
            assert.equal(g0.line[1].first, 'Ancêtre0'); assert.equal(g0.line[2].first, 'Ancêtre1'); assert.equal(g0.line[4].first, 'Ancêtre7', 'Sosa 8');
            assert.equal(g0.line[7], undefined, 'Sosa 64 est vivant : la génération 7 reste sans nom'); assert.ok(!JSON.stringify(g0).includes('Vivant'));
            assert.match(await page.textContent('.j48-ladder'), /Ancêtre0/); assert.ok(!(await page.textContent('.goose-page')).includes('Vivant'));
            const tiles0 = await page.$$eval('.j48-tile', l => l.length); assert.equal(tiles0, 2);
            await page.focus('.j48-board');
            for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown']) await page.keyboard.press(k);
            const g1 = await game(); assert.ok(g1.s.moves >= 3, `coups : ${g1.s.moves}`); assert.ok(g1.hist.length === g1.s.moves);
            await page.click('[data-j48-dir="right"]'); await page.click('[data-j48-dir="left"]');
            await page.click('[data-jp-hint]'); await page.waitForSelector('.j48-pad .is-hint'); assert.equal((await game()).hintsLeft, 2);
            const before = (await game()).s.moves; await page.click('[data-jp-undo]');
            const g2 = await game(); assert.equal(g2.s.moves, before - 1); assert.equal(g2.undos, 1); assert.match(await page.textContent('.jp-panel'), /ne compte pas pour le record/);
            await rules(/fusionnent/);
            // la partie est gardée : on ouvre autre chose puis on la reprend depuis la colonne de gauche
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            await page.click(`[data-jf-open="${g2.id}"]`); await page.waitForSelector('.j48-board');
            assert.deepEqual((await game()).s.cells, g2.s.cells);
            if (shots) await page.screenshot({path: path.join(shots, '2048.png'), fullPage: true});
            watch = false;
        });
        await t('🔢 2048 : la fin de partie compte le meilleur score (sans ↶)', async () => {
            await page.click('[data-jf-new]'); await setup('j2048'); await startGame('j2048'); watch = true;
            // une grille presque pleine : un coup à droite fusionne puis plus rien n'est possible
            // (écrite pendant que la partie est fermée, sinon elle se réenregistre en se fermant)
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
            const id = await J(() => { const J = window.LCNDA_JEUX_FAMILLE, g = J._games()[0]; g.s.cells = [2, 2, 5, 6, 4, 5, 4, 5, 5, 4, 5, 4, 4, 5, 4, 5]; g.s.top = 6; g.s.score = 100; J._write(g); return g.id; });
            await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.j48-board');
            await page.focus('.j48-board'); await page.keyboard.press('ArrowRight');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            const best = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').j2048?.['4-11']?.best?.v);
            assert.equal(best, (await game()).s.score); assert.match(await page.textContent('[data-jf-eyebrow]'), /^PARTIE TERMINÉE/);
            watch = false;
        });
        await t('💧 démineur : premier clic sûr, clic droit = étiquette, mode étiquette, on gagne en ouvrant les boîtes sèches, record, ↶', async () => {
            await page.click('[data-jf-new]'); await setup('demineur'); await startGame('demineur'); watch = true;
            assert.equal(await page.$$eval('.jdm-board .jdm-c', l => l.length), 81);
            await page.click('.jdm-board [data-i="40"]');
            let g = await game(); assert.equal(g.s.state, 'play'); assert.ok(g.s.opened >= 9);
            const closed = g.s.open.map((o, i) => (o ? -1 : i)).filter(i => i >= 0), mine = closed.find(i => g.s.mines[i]), dry = closed.filter(i => !g.s.mines[i]);
            await page.click(`.jdm-board [data-i="${mine}"]`, {button: 'right'}); assert.equal((await game()).s.flag[mine], 1, 'clic droit : étiquette');
            await page.click('[data-jdm-mode]'); const other = closed.find(i => i !== mine && g.s.mines[i]); await page.click(`.jdm-board [data-i="${other}"]`); assert.equal((await game()).s.flag[other], 1, 'mode étiquette');
            await page.click('[data-jdm-mode]');
            await rules(/tache d’humidité/);
            for (const i of dry) { const s = (await game()).s; if (s.state !== 'play') break; if (!s.open[i]) await page.click(`.jdm-board [data-i="${i}"]`); }
            g = await game(); assert.equal(g.s.state, 'won'); assert.equal(g.finished, true);
            assert.match(await page.textContent('.goose-status'), /Toutes les boîtes sèches sont ouvertes/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').demineur?.facile); assert.equal(rec.w, 1); assert.ok(rec.best.v >= 1);
            if (shots) await page.screenshot({path: path.join(shots, 'demineur.png'), fullPage: true});
            await page.click('[data-jp-undo]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].s.state === 'play');
            // perdre, puis ↶ : la boîte se referme
            const s2 = (await game()).s, wet = s2.mines.findIndex((v, i) => v && s2.flag[i] !== 1);
            await page.click(`.jdm-board [data-i="${wet}"]`); assert.equal((await game()).s.state, 'lost'); await page.waitForSelector('.jdm-c.is-boom');
            await page.click('[data-jp-undo]'); assert.equal((await game()).s.state, 'play');
            watch = false;
        });
        await t('🀄 mahjong : tuiles portraits de la généalogie (jamais le vivant), tuile bloquée refusée, paires, 💡, 🔀, ↶, gagné', async () => {
            await page.click('[data-jf-new]'); await setup('mahjong'); await page.click('[data-jf-seg="layout"][data-v="pyramide"]'); await page.click('[data-jf-seg="scope"][data-v="all"]');
            const g0 = await startGame('mahjong'); watch = true;
            assert.equal(g0.s.tiles.length, 56); assert.ok(g0.faces.some(f => f.k === 'p'), 'des personnes'); assert.ok(!JSON.stringify(g0.faces).match(/Vivant|Cachée/));
            assert.equal(await page.$$eval('.jmj-t', l => l.length), 56);
            const blocked = await page.$eval('.jmj-t.is-blocked', b => Number(b.dataset.i)); await page.click(`.jmj-t[data-i="${blocked}"]`, {force: true});
            assert.match(await page.textContent('.jp-panel'), /bloquée/); assert.equal((await game()).s.alive.filter(Boolean).length, 56);
            await page.click('[data-jp-hint]'); assert.equal(await page.$$eval('.jmj-t.is-hint', l => l.length), 2);
            const [a, b] = g0.s.solution[0]; await page.click(`.jmj-t[data-i="${a}"]`); await page.click(`.jmj-t[data-i="${b}"]`);
            assert.equal((await game()).s.alive.filter(Boolean).length, 54);
            await page.click('[data-jp-undo]'); assert.equal((await game()).s.alive.filter(Boolean).length, 56, '↶ remet la paire');
            await page.click('[data-jmj-shuffle]'); const g1 = await game(); assert.equal(g1.shuffles, 1); assert.notDeepEqual(g1.s.tiles.map(x => x.f), g0.s.tiles.map(x => x.f));
            await page.click('[data-jp-undo]'); assert.deepEqual((await game()).s.tiles.map(x => x.f), g0.s.tiles.map(x => x.f), '↶ du mélange');
            await rules(/libre/);
            // toute la partie, par la souris, en suivant la solution
            for (const [x, y] of g0.s.solution) { await page.click(`.jmj-t[data-i="${x}"]`); await page.click(`.jmj-t[data-i="${y}"]`); }
            const g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /La table est vide/);
            if (shots) await page.screenshot({path: path.join(shots, 'mahjong.png'), fullPage: true});
            watch = false;
        });
        await t('⚫ reversi contre l’ordinateur : un coup, il répond, ↶ ; côté paternel contre côté maternel avec les noms des parents', async () => {
            await page.click('[data-jf-new]'); await setup('reversi'); await startGame('reversi'); watch = true;
            assert.equal(await page.$$eval('.jrv-board .jrv-d', l => l.length), 4); assert.equal(await page.$$eval('.jrv-board .jrv-dot', l => l.length), 4);
            await page.click('.jrv-board [data-i="19"]');
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].moves.length >= 2, null, {timeout: 8000});
            assert.equal((await game()).moves[0], 19);
            await page.click('[data-jp-undo]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].moves.length === 0);
            await rules(/encadrer/);
            await page.click('[data-jf-new]'); await setup('reversi'); await page.click('[data-jf-seg="sides"][data-v="famille"]'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            const g = await startGame('reversi'); assert.match(g.parents[0], /^Ancêtre1 /); assert.match(g.parents[1], /^Ancêtre2 /, 'Sosa 2 et 3');
            assert.match(await page.textContent('[data-jf-sub]'), /le père : Ancêtre1 .* la mère : Ancêtre2 /);
            await page.click('.jrv-board [data-i="19"]'); await page.click('.jrv-board [data-i="18"]'); assert.equal((await game()).moves.length, 2, 'à deux : chacun son tour');
            if (shots) await page.screenshot({path: path.join(shots, 'reversi.png'), fullPage: true});
            watch = false;
        });
        await t('⚪ go à deux : capture, prisonniers, ko refusé, deux « passe », décompte et victoire ; contre l’ordinateur il répond', async () => {
            await page.click('[data-jf-new]'); await setup('go'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', ''); await startGame('go'); watch = true;
            const pt = name => { const c = 'ABCDEFGHJ'.indexOf(name[0]), r = 9 - Number(name.slice(1)); return `.jgo-grid [data-i="${r * 9 + c}"]`; };
            for (const x of ['E5', 'E6', 'J9', 'D5', 'J8', 'F5', 'J7', 'E4']) { if (x === 'pass') await page.click('[data-jgo-pass]'); else await page.click(pt(x)); }
            let g = await game(); assert.equal(g.moves.length, 8); assert.match(await page.textContent('.jp-bar'), /Prisonniers : 1/);
            await page.click('[data-jgo-pass]'); await page.keyboard.press('p'); await page.waitForSelector('.jgo-score');
            g = await game(); assert.equal(g.phase, 'count');
            await page.click('[data-jgo-ok]'); g = await game(); assert.equal(g.finished, true); assert.equal(g.phase, 'done'); assert.ok(g.final.total);
            assert.match(await page.textContent('[data-jf-eyebrow]'), /^PARTIE TERMINÉE/);
            await rules(/Ko/);
            if (shots) await page.screenshot({path: path.join(shots, 'go-fin.png'), fullPage: true});
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.phase, 'play'); assert.equal(g.finished, false);
            await page.click('[data-jf-new]'); await setup('go'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'facile'); await startGame('go');
            await page.click(pt('E5')); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].moves.length >= 2, null, {timeout: 8000});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await page.click('[data-jf-new]'); await setup('j2048'); await startGame('j2048'); await page.focus('.j48-board'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp');
            await page.click('[data-jf-new]'); await setup('demineur'); await startGame('demineur'); await page.click('.jdm-board [data-i="0"]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await page.evaluate(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    // les parties gardées sont limitées à 10 : on fait de la place
                    await J(() => { const J = window.LCNDA_JEUX_FAMILLE; if (J.gameCount() >= 8) localStorage.setItem('lcnda-jeux-famille-v1', JSON.stringify(J._games().slice(0, 2))); });
                    await page.click('[data-jf-new]').catch(() => {}); await page.waitForTimeout(150);
                    await setup(k);
                    if (k === 'demineur' && theme) await page.click('[data-jf-seg="level"][data-v="difficile"]');
                    if (k === 'go' && theme) await page.click('[data-jf-seg="n"][data-v="13"]');
                    const o1 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o1 <= 1, `${k} ${theme || 'clair'} préparation : ${o1}px de trop`);
                    await startGame(k); await page.waitForTimeout(250);
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${k} ${theme || 'clair'} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme || 'clair'}.png`), fullPage: true});
                }
            }
            await page.evaluate(() => { delete document.documentElement.dataset.theme; });
            await page.setViewportSize({width: 1440, height: 950});
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));

        // en anglais : la préparation et une partie de chaque jeu n'ont presque plus de français
        await t('en anglais : préparations et parties traduites', async () => {
            const RR = require('../scripts/i18n-remaining.js'), isFr = RR.make('en');
            const c2 = await browser.newContext({viewport: {width: 1300, height: 900}});
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
            await c2.addInitScript(() => { try { if (!sessionStorage.getItem('t-en')) { localStorage.setItem('lcnda-langue', 'en'); sessionStorage.setItem('t-en', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
            const p = await c2.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
            await p.goto(base); await p.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
            await p.evaluate(async () => { await window.LCNDA_APP.setModule('jeu'); }); await p.waitForSelector('select[name="variant"]');
            const opts = await p.$$eval('select[name="variant"] option', l => l.map(o => o.textContent));
            assert.ok(opts.includes('🔢 The generations 2048') && opts.includes('💧 Damp archives minesweeper'), opts.join(' | '));
            const texts = () => p.evaluate(() => {
                const el = document.querySelector('.goose-page'), out = new Set(), skip = 'script, style, textarea, svg text, .jf-player input, .side-button strong, .ui-avatar, .j48-nm, .j48-ladder span, [data-jf-sub], .jmj-t';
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
