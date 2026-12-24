'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 4 jeux anciens du groupe « plateau 4 » : ☥ Senet, 🏺 Jeu royal d'Ur, 👑 Tablut, 🐘 Échecs chinois (xiangqi).
 *     node tests/test-jeux-plateau4.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (require) : senet (bâtonnets, échange, protection, mur, arrêt obligé en 26, l'eau, sorties exactes,
 *    on rejoue avec 1, 4, 5, la main passe) ; ur (le plateau, prises, rosette du milieu sûre, rosettes qui font rejouer, sortie exacte,
 *    0 = la main passe) ; tablut (départ, déplacements en ligne, trône, prise en tenaille, trône hostile, le roi pris à 4, 3 ou 2,
 *    victoire au bord ou au coin) ; xiangqi (comptes « perft » de référence 44 / 1 920 / 79 666, généraux face à face, cheval et
 *    éléphant bloqués, fleuve, canon qui saute, soldat, mat). Pour chaque jeu, l'ordinateur « difficile » bat nettement le « facile ».
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (clics, ↶, ordinateur qui répond),
 *    reprise après rechargement, règles avec l'histoire et le lien ↗ Wikipédia, prénoms d'ancêtres (jamais un vivant ni une fiche
 *    confidentielle), idéogrammes ou lettres, aucun POST, 390 px clair et sombre sans débordement, anglais, kiosque, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const L = require('../assets/js/app-jeu-famille-logique.js');
const S = require('../assets/js/app-jeu-plateau4-senet-moteur.js');
const U = require('../assets/js/app-jeu-plateau4-ur-moteur.js');
const T = require('../assets/js/app-jeu-plateau4-tablut-moteur.js');
const X = require('../assets/js/app-jeu-plateau4-xiangqi-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['senet', 'ur', 'tablut', 'xiangqi'];

/** une course entière entre deux niveaux : rend le nombre de victoires du premier */
function raceDuel(E, a, b, games, seed) {
    let w = 0;
    for (let k = 0; k < games; k++) {
        const s = E.create(), R = L.rng(seed + k), lv = k % 2 ? [b, a] : [a, b]; let g = 0;
        while (!s.over && g++ < 6000) { E.roll(s, R); if (s.phase !== 'move') continue; const m = E.bestMove(s, {level: lv[s.turn], rand: R}); assert.ok(E.move(s, m.from, m.to).ok, 'coup légal'); }
        assert.ok(s.over, 'la partie finit');
        if (lv[s.winner] === a) w++;
    }
    return w;
}

(async () => {
    console.log('☥ Senet (moteur)');
    const sb = (p0, p1, thr, turn = 0) => { const s = S.create(); s.pos = [p0.slice(), p1.slice()]; s.turn = turn; S.setThrow(s, thr); return s; };
    await t('départ : 5 pions chacun en alternance ; 4 bâtonnets (1 à 5, chances sur 16) ; on rejoue avec 1, 4, 5', () => {
        const s = S.create(); assert.deepEqual(s.pos, [[0, 2, 4, 6, 8], [1, 3, 5, 7, 9]]);
        assert.equal(S.THROWS.reduce((n, [, w]) => n + w, 0), 16);
        const seen = new Set(); const R = L.rng('st'); for (let k = 0; k < 400; k++) { const r = S.throwSticks(R); seen.add(r.v); assert.equal(r.sticks.length, 4); assert.equal(r.v, r.sticks.filter(Boolean).length || 5); }
        assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5]);
        const a = sb([0, 2, 4, 6, 8], [1, 3, 5, 7, 9], 4); assert.ok(S.move(a, 8, 12).ok); assert.deepEqual([a.turn, a.extra], [0, true], '4 : on rejoue');
        const b = sb([0, 2, 4, 6, 8], [1, 3, 5, 7, 9], 2); assert.ok(S.move(b, 8, 10).ok); assert.equal(b.turn, 1, '2 : la main passe');
    });
    await t('échange avec un pion seul ; deux pions côte à côte protégés ; trois font un mur ; jamais sur un des siens', () => {
        const s = sb([3], [4], 1); const r = S.move(s, 3, 4); assert.ok(r.ok && r.swap); assert.deepEqual(s.pos, [[4], [3]]);
        assert.equal(S.target(sb([3], [4, 5, 12], 1), 0, 3, 1), -1, 'protégé');
        assert.equal(S.target(sb([2], [4, 5, 6, 20], 5), 0, 2, 5), -1, 'le mur de trois');
        assert.equal(S.target(sb([2], [4, 5, 20], 5), 0, 2, 5), 7, 'deux ne font pas un mur');
        assert.equal(S.target(sb([2, 3], [20], 1), 0, 2, 1), -1, 'pas sur un des siens');
    });
    await t('case 26 : arrêt obligé ; 27 (l’eau) renvoie en 15 ou avant ; 28, 29, 30 sortent avec 3, 2, 1 ; cases sûres ; la main passe', () => {
        assert.equal(S.target(sb([23], [0], 4), 0, 23, 4), -1, 'on ne dépasse pas 26 sans s’y arrêter'); assert.equal(S.target(sb([23], [0], 2), 0, 23, 2), 25);
        const w = sb([25], [0], 1); const r = S.move(w, 25, 26); assert.equal(r.water, 14); assert.deepEqual(w.pos[0], [14]);
        const w2 = sb([25], [14], 1); S.move(w2, 25, 26); assert.deepEqual(w2.pos[0], [13], 'la case 15 prise : la première libre avant');
        assert.equal(S.target(sb([27], [0], 3), 0, 27, 3), S.OFF); assert.equal(S.target(sb([27], [0], 1), 0, 27, 1), -1);
        assert.equal(S.target(sb([28], [0], 2), 0, 28, 2), S.OFF); assert.equal(S.target(sb([29], [0], 1), 0, 29, 1), S.OFF); assert.equal(S.target(sb([25], [0], 5), 0, 25, 5), S.OFF);
        assert.equal(S.target(sb([24], [25, 0], 1), 0, 24, 1), -1, 'la case 26 est sûre');
        const e = sb([27], [0], 3); assert.ok(S.move(e, 27, S.OFF).win !== false); assert.deepEqual([e.over, e.winner], [true, 0], 'tous sortis : gagné');
        const p = S.create(); p.pos = [[27], [0]]; S.setThrow(p, 2); assert.deepEqual([p.passed, p.turn, p.phase], [true, 1, 'roll'], 'aucun coup : la main passe');
    });
    await t('l’ordinateur : coups légaux, la partie finit ; le difficile bat nettement le facile', () => {
        const w = raceDuel(S, 'difficile', 'facile', 24, 'sn'); assert.ok(w >= 17, `${w} / 24`);
    });

    console.log('🏺 Jeu royal d’Ur (moteur)');
    const ub = (p0, p1, thr, turn = 0) => { const s = U.create(); s.pos = [p0.concat(Array(7 - p0.length).fill(15)), p1.concat(Array(7 - p1.length).fill(15))]; s.turn = turn; U.setThrow(s, thr); return s; };
    await t('le plateau : 3 × 8, la rangée du milieu partagée, rosettes aux coins et au milieu', () => {
        assert.deepEqual(U.cell(0, 1), {r: 2, c: 3}); assert.deepEqual(U.cell(0, 4), {r: 2, c: 0}); assert.deepEqual(U.cell(1, 4), {r: 0, c: 0});
        assert.deepEqual(U.cell(0, 5), U.cell(1, 5)); assert.deepEqual(U.cell(0, 8), {r: 1, c: 3}); assert.deepEqual(U.cell(0, 14), {r: 2, c: 6}); assert.deepEqual(U.cell(0, 13), {r: 2, c: 7});
        const cells = new Set(); for (let q = 1; q <= 14; q++) for (const p of [0, 1]) { const {r, c} = U.cell(p, q); cells.add(r * 8 + c); }
        assert.equal(cells.size, 20, '20 cases');
        assert.equal(U.THROWS.reduce((n, [, w]) => n + w, 0), 16);
    });
    await t('prise au milieu (retour au départ) ; la rosette du milieu protège ; chacun sa rangée ; sortie exacte ; 0 = la main passe', () => {
        const c = ub([3], [6], 3); const r = U.move(c, 3, 6); assert.ok(r.cap); assert.equal(c.pos[1][0], 0);
        assert.equal(U.target(ub([5], [8], 3), 0, 5, 3), -1, 'rosette du milieu');
        assert.equal(U.target(ub([1], [3], 2), 0, 1, 2), 3, 'la case 3 de l’autre est dans sa rangée à lui');
        assert.equal(U.target(ub([13], [0], 2), 0, 13, 2), 15); assert.equal(U.target(ub([13], [0], 3), 0, 13, 3), -1);
        assert.equal(U.target(ub([1, 3], [0], 2), 0, 1, 2), -1, 'pas sur un des siens');
        const z = U.create(); U.setThrow(z, 0); assert.deepEqual([z.passed, z.turn], [true, 1]);
        const e = U.create(); U.setThrow(e, 1); assert.ok(U.moves(e).some(m => m.from === 0 && m.to === 1), 'entrer un pion');
    });
    await t('une rosette fait rejouer ; tous sortis = gagné', () => {
        const s = ub([1], [0], 3); assert.ok(U.move(s, 1, 4).rosette); assert.deepEqual([s.turn, s.extra], [0, true]);
        const e = ub([14], [0], 1); U.move(e, 14, 15); assert.deepEqual([e.over, e.winner], [true, 0]);
    });
    await t('l’ordinateur : coups légaux, la partie finit ; le difficile bat nettement le facile', () => {
        const w = raceDuel(U, 'difficile', 'facile', 16, 'ur'); assert.ok(w >= 12, `${w} / 16`);
    });

    console.log('👑 Tablut (moteur)');
    const tb = (cells, turn = 0, goal = 'bord') => { const s = T.create(goal); s.b.fill(''); Object.entries(cells).forEach(([i, v]) => { s.b[Number(i)] = v; }); s.turn = turn; return s; };
    await t('départ : 16 attaquants, 8 défenseurs, le roi sur le trône ; les attaquants commencent ; en ligne droite sans sauter', () => {
        const s = T.create(); assert.deepEqual(['A', 'D', 'K'].map(x => s.b.filter(v => v === x).length), [16, 8, 1]); assert.equal(s.b[T.THRONE], 'K'); assert.equal(s.turn, 0);
        assert.ok(T.legal(s).every(m => s.b[m.from] === 'A'));
        assert.deepEqual(T.dests(s, T.at(0, 3)).sort((a, b) => a - b), [T.at(0, 0), T.at(0, 1), T.at(0, 2), T.at(1, 3), T.at(2, 3), T.at(3, 3)].sort((a, b) => a - b));
        const th = tb({[T.at(4, 1)]: 'D', [T.at(7, 7)]: 'K', [T.at(0, 0)]: 'A'}, 1);
        const d = T.dests(th, T.at(4, 1)); assert.ok(!d.includes(T.THRONE) && d.includes(T.at(4, 5)), 'on passe par-dessus le trône vide sans s’y arrêter');
    });
    await t('prise en tenaille ; se poser entre deux ennemis est sans danger ; le trône vide est hostile', () => {
        const s = tb({[T.at(2, 2)]: 'A', [T.at(2, 3)]: 'D', [T.at(5, 4)]: 'A', [T.at(7, 7)]: 'K'});
        const r = T.play(s, {from: T.at(5, 4), to: T.at(2, 4)}); assert.deepEqual(r.caps, [T.at(2, 3)]);
        const safe = tb({[T.at(2, 2)]: 'A', [T.at(2, 4)]: 'A', [T.at(5, 3)]: 'D', [T.at(7, 7)]: 'K', [T.at(8, 0)]: 'A'}, 1);
        assert.deepEqual(T.play(safe, {from: T.at(5, 3), to: T.at(2, 3)}).caps, []); assert.equal(safe.b[T.at(2, 3)], 'D');
        const th = tb({[T.at(4, 5)]: 'D', [T.at(7, 6)]: 'A', [T.at(7, 7)]: 'K'});
        assert.deepEqual(T.play(th, {from: T.at(7, 6), to: T.at(4, 6)}).caps, [T.at(4, 5)], 'contre le trône vide');
    });
    await t('le roi : 4 côtés sur le trône, 3 à côté du trône, 2 ailleurs ; il gagne au bord, ou au coin avec l’option', () => {
        const k4 = tb({[T.THRONE]: 'K', [T.at(3, 4)]: 'A', [T.at(4, 3)]: 'A', [T.at(4, 5)]: 'A', [T.at(5, 7)]: 'A'});
        T.play(k4, {from: T.at(5, 7), to: T.at(5, 4)}); assert.deepEqual([k4.over, k4.winner, k4.reason], [true, 0, 'roi']);
        const k3 = tb({[T.THRONE]: 'K', [T.at(3, 4)]: 'A', [T.at(4, 3)]: 'A', [T.at(5, 7)]: 'A', [T.at(0, 0)]: 'D'});
        T.play(k3, {from: T.at(5, 7), to: T.at(5, 4)}); assert.equal(k3.over, false, 'trois côtés ne suffisent pas sur le trône');
        const ka = tb({[T.at(3, 4)]: 'K', [T.at(3, 3)]: 'A', [T.at(3, 5)]: 'A', [T.at(2, 7)]: 'A'});
        T.play(ka, {from: T.at(2, 7), to: T.at(2, 4)}); assert.equal(ka.winner, 0, 'à côté du trône : 3 côtés');
        const k2 = tb({[T.at(2, 2)]: 'K', [T.at(2, 1)]: 'A', [T.at(6, 3)]: 'A', [T.at(8, 8)]: 'D'});
        T.play(k2, {from: T.at(6, 3), to: T.at(2, 3)}); assert.equal(k2.winner, 0, 'ailleurs : en tenaille');
        const e = tb({[T.at(1, 1)]: 'K', [T.at(5, 5)]: 'A'}, 1); T.play(e, {from: T.at(1, 1), to: T.at(0, 1)}); assert.deepEqual([e.winner, e.reason], [1, 'fuite']);
        const c = tb({[T.at(1, 1)]: 'K', [T.at(5, 5)]: 'A'}, 1, 'coin'); T.play(c, {from: T.at(1, 1), to: T.at(0, 1)}); assert.equal(c.over, false, 'option coins : le bord ne suffit pas');
        c.turn = 1; T.play(c, {from: T.at(0, 1), to: T.at(0, 0)}); assert.deepEqual([c.winner, c.reason], [1, 'fuite']);
        const ca = tb({[T.at(0, 3)]: 'A', [T.at(5, 5)]: 'K'}, 0, 'coin'); assert.ok(!T.dests(ca, T.at(0, 3)).includes(0), 'seul le roi va au coin');
    });
    await t('l’ordinateur : coups légaux ; le difficile bat nettement le facile (au bord et au coin)', () => {
        let w = 0, n = 0;
        for (const goal of ['bord', 'coin']) for (let k = 0; k < 4; k++) {
            const s = T.create(goal), R = L.rng('tb' + goal + k), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; let g = 0;
            while (!s.over && g++ < 300) assert.ok(T.play(s, T.bestMove(s, {level: lv[s.turn], rand: R, ms: 1e9, depth: lv[s.turn] === 'difficile' ? 3 : 0})), 'coup légal');
            n++; if (s.winner >= 0 && lv[s.winner] === 'difficile') w++;
        }
        assert.ok(w >= 7, `${w} / ${n}`); // profondeur fixée (et non le temps) : le même résultat sur toute machine
    });

    console.log('🐘 Échecs chinois (moteur)');
    const perft = (s, d) => { if (!d) return 1; let n = 0; for (const m of X.legal(s)) { const u = X.make(s, m); n += perft(s, d - 1); X.unmake(s, m, u); } return n; };
    await t('les comptes de référence depuis le départ : 44, 1 920, 79 666 positions', () => {
        const s = X.create(); assert.deepEqual([1, 2, 3].map(d => perft(s, d)), [44, 1920, 79666]); assert.equal(X.toText(s), X.START);
    });
    await t('généraux face à face interdits ; palais ; cheval et éléphant bloqués ; éléphant sans passer le fleuve', () => {
        const f = X.fromText('4k4/9/9/9/9/9/9/9/9/3K5 r'); assert.deepEqual(X.legal(f).map(m => X.sqName(m.to)), ['d2'], 'pas en e1 (face au général noir), pas hors du palais');
        const h = X.fromText('3k5/9/9/9/4P4/4H4/9/9/9/5K3 r'); const hm = X.legal(h).filter(m => m.p === 'H').map(m => X.sqName(m.to)).sort();
        assert.ok(!hm.includes('d7') && !hm.includes('f7'), 'jambe du cheval bloquée vers le haut'); assert.ok(hm.includes('c6') && hm.includes('d3'));
        const e = X.fromText('3k5/9/9/9/9/2E6/9/9/9/5K3 r'); assert.deepEqual(X.legal(e).filter(m => m.p === 'E').map(m => X.sqName(m.to)).sort(), ['a3', 'e3'], 'l’éléphant ne passe pas le fleuve');
        const eb = X.fromText('3k5/9/9/9/9/9/9/9/1P7/2E2K3 r'); assert.deepEqual(X.legal(eb).filter(m => m.p === 'E').map(m => X.sqName(m.to)), ['e3'], 'œil de l’éléphant bouché');
    });
    await t('le canon prend en sautant exactement une pièce ; le soldat va de côté après le fleuve ; mat', () => {
        const c = X.fromText('3k5/9/9/9/9/9/r8/P8/9/C3K4 r'); const cm = X.legal(c).filter(m => m.p === 'C');
        assert.ok(cm.some(m => X.sqName(m.to) === 'a4' && m.cap === 'r'), 'prise par-dessus le soldat'); assert.ok(!cm.some(m => m.cap === 'P'));
        const p = X.fromText('3k5/9/9/9/2P6/9/P8/9/9/4K4 r'); const pm = X.legal(p).filter(m => m.p === 'P').map(m => X.sqName(m.to)).sort();
        assert.deepEqual(pm, ['a5', 'b6', 'c7', 'd6'], 'avant le fleuve : tout droit ; après : aussi de côté');
        const m = X.fromText('3k5/R8/9/9/9/9/9/9/1R7/4K4 r'); const r = X.play(m, {from: X.at(8, 1), to: X.at(0, 1)});
        assert.ok(r); assert.deepEqual([m.over, m.reason, m.winner], [true, 'mat', 'r']);
    });
    await t('l’ordinateur : coups légaux ; le difficile bat nettement le facile', () => {
        let w = 0;
        for (let k = 0; k < 4; k++) {
            const s = X.create(), R = L.rng('xq' + k), lv = k % 2 ? ['facile', 'difficile'] : ['difficile', 'facile']; let g = 0;
            while (!s.over && g++ < 300) { const lvl = lv[s.turn === 'r' ? 0 : 1], mv = X.bestMove(s, {level: lvl, rand: R, ms: 1e9, depth: lvl === 'difficile' ? 3 : 0}).move; assert.ok(X.play(s, mv), 'coup légal'); }
            const wi = s.winner === 'r' ? 0 : s.winner === 'b' ? 1 : -1; if (wi >= 0 && lv[wi] === 'difficile') w++;
        }
        assert.ok(w >= 3, `${w} / 4`);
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-plateau4-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('p4-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('p4-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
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
    const rulesCheck = async (page, re) => {
        await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules');
        assert.match(await page.textContent('dialog[open]'), re);
        const href = await page.getAttribute('dialog[open] .jp4-hist a', 'href'); assert.match(href, /^https:\/\/fr\.wikipedia\.org\/wiki\//);
        await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    };
    /** une course : lancer puis jouer le premier coup permis (en cliquant) ; rend vrai si un pion a bougé */
    const raceTurn = async (page, cls) => {
        await page.click('[data-jp4-roll]');
        const g = await game(page);
        if (g.s.phase !== 'move') return false;
        const m = await page.evaluate(k => (k === 'senet' ? window.LCNDA_SENET : window.LCNDA_UR).moves(window.LCNDA_JEUX_FAMILLE._games()[0].s)[0], g.kind);
        const p = g.s.turn, cell = q => `.${cls}-box [data-q="${q}"]${g.kind === 'ur' && (q === 0 || q === 15 || q <= 4 || q >= 13) ? `[data-p="${p}"]` : ''}`;
        if (!await page.$(`.${cls}-box .is-sel`)) await page.click(cell(m.from));
        await page.waitForSelector(`.${cls}-box .is-to, [data-jp4-off]`);
        if (m.to === (g.kind === 'senet' ? 30 : 15) && await page.$('[data-jp4-off]')) await page.click('[data-jp4-off]'); else await page.click(cell(m.to));
        return true;
    };
    try {
        const page = await openPage();
        await t('les 4 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'echecs', 'fanorona'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('☥ senet contre l’ordinateur : lancer, jouer, il répond ; ↶ ; prénoms d’ancêtres ; reprise après rechargement ; règles reconstituées + ↗ Wikipédia', async () => {
            await setupOn(page, 'senet'); await page.click('[data-jf-seg="fam"][data-v="prenoms"]');
            const g0 = await startGame(page, 'senet'); watch = true;
            assert.equal(g0.fams.length, 2); assert.ok(!g0.fams.some(a => /Zorbak|Plimbo/.test(a.name)), 'jamais un vivant ni une fiche confidentielle');
            assert.equal(await page.$$eval('.jsn-board [data-q]', l => l.length), 30);
            assert.equal(await page.$$eval('.jsn-board .jsn-pc', l => l.length), 10);
            let moved = false;
            for (let k = 0; k < 6 && !moved; k++) { await until(page, `${G}.s.turn === 0 && ${G}.s.phase === 'roll' || ${G}.s.over`, null, 20000); moved = await raceTurn(page, 'jsn'); }
            assert.ok(moved, 'un pion a bougé');
            await until(page, `${G}.s.turn === 0 && ${G}.s.phase === 'roll' || ${G}.s.over`, null, 20000);
            assert.ok((await game(page)).hist.length >= 2);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.turn === 0`);
            const id = (await game(page)).id, snap = JSON.stringify((await game(page)).s.pos);
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('senet'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jsn-board');
            assert.equal(JSON.stringify((await game(page)).s.pos), snap, 'la même partie');
            await rulesCheck(page, /reconstitution/);
            if (shots) await page.screenshot({path: path.join(shots, 'senet.png'), fullPage: true});
            watch = false;
        });
        await t('🏺 ur à deux : lancer, faire entrer un pion par la réserve, la main passe ; les rosettes ; ↶', async () => {
            await setupOn(page, 'ur'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'ur'); watch = true;
            assert.equal(await page.$$eval('.jur-board .jur-ros', l => l.length), 5, '5 rosettes (2 par camp + celle du milieu)');
            assert.equal(await page.$$eval('.jur-board .jur-tray', l => l.length), 4);
            let moved = false;
            for (let k = 0; k < 8 && !moved; k++) moved = await raceTurn(page, 'jur');
            assert.ok(moved);
            const g = await game(page); assert.ok(g.s.pos.flat().some(q => q > 0 && q < 15), 'un pion est entré');
            const before = JSON.stringify(g.s);
            await page.click('[data-jp-undo]'); assert.notEqual(JSON.stringify((await game(page)).s), before);
            await rulesCheck(page, /tablette/);
            if (shots) await page.screenshot({path: path.join(shots, 'ur.png'), fullPage: true});
            watch = false;
        });
        await t('👑 tablut contre l’ordinateur (option coins) : déplacer un attaquant, il répond ; ↶ ; les coins marqués', async () => {
            await setupOn(page, 'tablut'); await page.click('[data-jf-seg="goal"][data-v="coin"]');
            const g0 = await startGame(page, 'tablut'); watch = true; assert.equal(g0.s.goal, 'coin');
            assert.equal(await page.$$eval('.jtb-board .jtb-c', l => l.length), 81); assert.equal(await page.$$eval('.jtb-board .is-corner', l => l.length), 4);
            assert.equal(await page.$$eval('.jtb-board .jtb-pc', l => l.length), 25);
            await page.click(`.jtb-board [data-i="${T.at(0, 3)}"]`); await page.waitForSelector('.jtb-board .is-to');
            await page.click(`.jtb-board [data-i="${T.at(2, 3)}"]`);
            await until(page, `${G}.s.ply >= 2`, null, 20000);
            { const b = (await game(page)).s.b; assert.equal(b[T.at(0, 3)], ''); assert.equal(b.filter(v => v === 'D').length + b.filter(v => v === 'A').length >= 23, true); }
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.ply === 0`);
            await rulesCheck(page, /Linné/);
            if (shots) await page.screenshot({path: path.join(shots, 'tablut.png'), fullPage: true});
            watch = false;
        });
        await t('🐘 échecs chinois à deux : idéogrammes, canon au centre, un coup noir, ↶ ; en lettres françaises ; contre l’ordinateur il répond', async () => {
            await setupOn(page, 'xiangqi'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', '');
            await startGame(page, 'xiangqi'); watch = true;
            assert.equal(await page.$$eval('.jxq-board .jxq-pt', l => l.length), 90); assert.equal(await page.$$eval('.jxq-board .jxq-pc', l => l.length), 32);
            assert.match(await page.textContent('.jxq-board'), /帥/);
            await page.click(`.jxq-board [data-i="${X.at(7, 1)}"]`); await page.waitForSelector('.jxq-board .is-to');
            await page.click(`.jxq-board [data-i="${X.at(7, 4)}"]`);
            await until(page, `${G}.s.turn === 'b'`);
            await page.click(`.jxq-board [data-i="${X.at(0, 1)}"]`); await page.click(`.jxq-board [data-i="${X.at(2, 2)}"]`);
            await until(page, `${G}.s.ply === 2`);
            assert.equal(await page.$$eval('.jxq-log li', l => l.length), 2);
            await page.click('[data-jp-undo]'); await until(page, `${G}.s.ply === 1`);
            await rulesCheck(page, /fleuve/);
            await page.click('[data-jf-new]'); await setupOn(page, 'xiangqi'); await page.click('[data-jf-seg="glyphs"][data-v="lettres"]'); await page.selectOption('.jf-player[data-i="1"] select[name="pai"]', 'facile');
            await startGame(page, 'xiangqi');
            const txt = await page.textContent('.jxq-board'); assert.ok(/Ca/.test(txt) && !/帥/.test(txt), 'lettres françaises');
            await page.click(`.jxq-board [data-i="${X.at(6, 4)}"]`); await page.click(`.jxq-board [data-i="${X.at(5, 4)}"]`);
            await until(page, `${G}.s.ply >= 2`, null, 20000);
            if (shots) await page.screenshot({path: path.join(shots, 'xiangqi.png'), fullPage: true});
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
        await t('en anglais : les 4 préparations, parties et règles n’ont presque plus de français ; le lien va sur Wikipédia en anglais', async () => {
            const R = require('../scripts/i18n-remaining.js'), isFr = R.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jp2-badge, .jxq-log, .jxq-pc';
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
                assert.match(await en.getAttribute('dialog[open] .jp4-hist a', 'href'), /^https:\/\/en\.wikipedia\.org\//);
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
            }
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.context().close();
        });
        await t('mode consultation (kiosque) : les jeux se lancent et se jouent, rien n’est écrit sur le serveur', async () => {
            const kp = await openPage();
            const kin = await kp.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            try {
                await kp.goto(base); await kp.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('senet'), null, {timeout: 30000});
                await kp.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); }); await kp.waitForSelector('select[name="variant"]');
                watch = true; posts.length = 0;
                await kp.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); }
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
