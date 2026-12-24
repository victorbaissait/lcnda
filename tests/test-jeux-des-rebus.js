'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test du groupe « dés et rébus » : ♦️ Poker d'as, 🐷 Le cochon, ⚀ Zanzibar, 🔣 Rébus des noms et des villages.
 *     node tests/test-jeux-des-rebus.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour les moteurs seuls)
 * 1. Les moteurs sans écran (require) : les mains du poker d'as dans l'ordre, le premier fixe le nombre de lancers, la belle ;
 *    le cochon (un 1 perd le tour, deux 1 tout le score) ; zanzibar (les coups, les jetons qui passent, la belle) ; parties entières
 *    jouées par l'ordinateur seul, de 2 à 6 joueurs ; le niveau difficile bat le facile ; les rébus (la découpe du trésor reprise,
 *    les rébus de tous les jours, indices dans l'ordre, points, jamais un vivant ni une fiche confidentielle) ; les traductions.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (lancer, garder, s'arrêter,
 *    l'ordinateur joue ; reprise après rechargement ; rébus avec erreur, indice, bonne réponse, ↶), aucun POST, 390 px clair et sombre
 *    sans débordement, anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

// les rébus reprennent la découpe du trésor (window.LCNDA_EXT.L21qb) : on charge les trésors comme dans l'app
global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/heritage-tresors-lot21.js');
require('../assets/js/heritage-tresors-lot25.js');
require('../assets/js/heritage-tresors-lot21quater-b.js');
const MO = require('../assets/js/app-jeu-mots-moteur.js');
const D = require('../assets/js/app-jeu-des2-moteur.js');
const RB = require('../assets/js/app-jeu-rebus-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['pokerdas', 'cochon', 'zanzibar', 'rebus'];
/** une partie jouée par l'ordinateur à toutes les places */
function aiGame(G, levels, seed, opts = {}) {
    const R = L.rng(seed), s = G.create(levels.length, opts); let guard = 0;
    while (!s.over && guard++ < 20000) G.aiTurn(s, levels[G.current(s)], R);
    return s;
}
/** sur n parties à deux (chacun commence une fois sur deux), combien en gagne le difficile contre le facile */
function duel(G, n, opts = {}) {
    let w = 0;
    for (let k = 0; k < n; k++) { const lv = k % 2 ? ['difficile', 'facile'] : ['facile', 'difficile'], s = aiGame(G, lv, `duel-${k}`, opts); if (lv[s.winner] === 'difficile') w++; }
    return w;
}
/** des dés truqués : la suite donnée, puis au hasard */
const seq = list => { let i = 0; return () => (i < list.length ? (list[i++] - 1) / 6 + 0.01 : Math.random()); };

(async () => {
    console.log('♦️ Poker d’as (moteur)');
    const PK = D.poker;
    await t('les mains, de la meilleure à la moins bonne ; à main égale, les cartes départagent', () => {
        const hands = [[6, 6, 6, 6, 6], [1, 1, 1, 1, 6], [6, 6, 6, 5, 5], [2, 3, 4, 5, 6], [1, 2, 3, 4, 5], [4, 4, 4, 1, 2], [6, 6, 5, 5, 1], [6, 6, 1, 2, 3], [1, 2, 3, 4, 6]];
        const cats = hands.map(h => PK.rank(h).cat); assert.deepEqual(cats, [8, 7, 6, 5, 4, 3, 2, 1, 0]);
        for (let i = 1; i < hands.length; i++) assert.ok(PK.rank(hands[i - 1]).strength > PK.rank(hands[i]).strength, i);
        assert.ok(PK.rank([6, 6, 1, 2, 3]).strength > PK.rank([5, 5, 1, 2, 3]).strength, 'paire d’as > paire de rois');
        assert.ok(PK.rank([3, 3, 1, 2, 6]).strength > PK.rank([3, 3, 1, 2, 5]).strength, 'la carte haute');
        assert.equal(PK.rank([5, 3, 4, 6, 2]).strength, PK.rank([2, 3, 4, 5, 6]).strength, 'l’ordre des dés ne compte pas');
        assert.deepEqual(PK.CATS, ['Rien', 'Paire', 'Deux paires', 'Brelan', 'Petite suite', 'Grande suite', 'Full', 'Carré', 'Cinq pareils']);
    });
    await t('trois lancers au plus, dés gardés ; le premier fixe le nombre de lancers des autres ; égalité : la belle', () => {
        const s = PK.create(2, {target: 3});
        assert.equal(PK.current(s), 0); assert.ok(PK.roll(s, seq([6, 6, 2, 3, 4])));
        assert.ok(PK.toggleKeep(s, 0)); assert.ok(PK.toggleKeep(s, 1));
        PK.roll(s, seq([6, 1, 1]));
        assert.deepEqual(s.round.dice, [6, 6, 6, 1, 1]); assert.equal(PK.rank(s.round.dice).cat, 6);
        assert.ok(PK.stop(s)); assert.equal(s.round.limit, 2, 'le premier a lancé 2 fois');
        PK.roll(s, seq([2, 2, 2, 3, 4])); PK.roll(s, seq([2, 2, 2, 3, 4]));
        assert.equal(s.wins[0], 1, 'le full gagne la manche'); assert.equal(s.last.winner, 0); assert.equal(s.round.order[0], 1, 'le suivant ouvre');
        // égalité parfaite → la belle, un seul lancer
        const e = PK.create(2); PK.roll(e, seq([1, 2, 3, 4, 5])); PK.stop(e); PK.roll(e, seq([5, 4, 3, 2, 1]));
        assert.ok(e.round.barrage); assert.equal(e.round.limit, 1); assert.deepEqual(e.last.tie, [0, 1]);
        PK.roll(e, seq([6, 6, 6, 6, 6])); PK.roll(e, seq([1, 2, 3, 4, 6]));
        assert.equal(e.wins[0], 1); assert.ok(!e.round.barrage);
    });
    await t('parties entières, ordinateurs seuls, de 2 à 6 joueurs × 3 niveaux ; le gagnant a ses manches', () => {
        for (const n of [2, 3, 6]) for (const lv of ['facile', 'moyen', 'difficile']) {
            const s = aiGame(PK, Array(n).fill(lv), `pk${n}${lv}`, {target: 3});
            assert.ok(s.over, `${n} ${lv}`); assert.equal(s.wins[s.winner], 3); assert.ok(s.wins.every(w => w <= 3));
        }
    });

    console.log('🐷 Le cochon (moteur)');
    const PG = D.cochon;
    await t('un 1 fait perdre le tour ; on marque quand on veut ; à deux dés, deux 1 font retomber le score à 0', () => {
        const s = PG.create(2, {target: 100});
        assert.ok(!PG.canHold(s)); PG.roll(s, seq([5])); PG.roll(s, seq([4])); assert.equal(s.T, 9);
        assert.ok(PG.hold(s)); assert.deepEqual(s.scores, [9, 0]); assert.equal(s.turn, 1);
        PG.roll(s, seq([6])); PG.roll(s, seq([1])); assert.deepEqual(s.scores, [9, 0]); assert.equal(s.turn, 0); assert.equal(s.last.bust, 'tour'); assert.equal(s.last.lost, 6);
        const d = PG.create(2, {dice: 2}); d.scores = [40, 0];
        PG.roll(d, seq([3, 4])); assert.equal(d.T, 7); PG.roll(d, seq([1, 5])); assert.deepEqual(d.scores, [40, 0], 'un 1 : le tour');
        d.turn = 0; PG.roll(d, seq([1, 1])); assert.deepEqual(d.scores, [0, 0], 'deux 1 : tout'); assert.equal(d.last.bust, 'tout');
        const w = PG.create(2, {target: 50}); w.scores = [45, 0]; PG.roll(w, seq([6])); PG.hold(w); assert.ok(w.over); assert.equal(w.winner, 0);
    });
    await t('parties entières, ordinateurs seuls, un ou deux dés, de 2 à 6 joueurs ; le gagnant a atteint le but', () => {
        for (const dice of [1, 2]) for (const n of [2, 4, 6]) for (const lv of ['facile', 'moyen', 'difficile']) {
            const s = aiGame(PG, Array(n).fill(lv), `pg${dice}${n}${lv}`, {dice, target: 100});
            assert.ok(s.over); assert.ok(s.scores[s.winner] >= 100, JSON.stringify(s.scores));
        }
        assert.equal(PG.decide({...PG.create(2), rolls: 1, T: 30, scores: [80, 10]}, 'difficile'), 'hold', 'il peut gagner : il marque');
        assert.equal(PG.decide({...PG.create(2), rolls: 1, T: 12, scores: [10, 90]}, 'difficile'), 'roll', 'l’autre va gagner : il tente');
    });

    console.log('⚀ Zanzibar (moteur)');
    const ZZ = D.zanzi;
    await t('les coups : 4-5-6, brelans (1-1-1 le plus fort), 1-2-3, puis les points (as 100, six 60)', () => {
        const order = [[4, 5, 6], [1, 1, 1], [6, 6, 6], [2, 2, 2], [1, 2, 3], [1, 1, 6], [1, 6, 5], [6, 6, 5], [5, 4, 2], [2, 2, 3]];
        for (let i = 1; i < order.length; i++) assert.ok(ZZ.rank(order[i - 1]).strength > ZZ.rank(order[i]).strength, order[i].join(''));
        assert.deepEqual([4, 3, 2, 1].map(v => v), [[6, 5, 4], [3, 3, 3], [3, 2, 1], [6, 1, 2]].map(d => ZZ.rank(d).value));
        assert.equal(ZZ.rank([1, 1, 6]).n, 260); assert.equal(ZZ.rank([5, 4, 2]).n, 11);
    });
    await t('le meilleur coup donne ses jetons au moins bon ; à coup égal, moins de lancers gagne ; égalité pour le moins bon : la belle', () => {
        const s = ZZ.create(3, {tokens: 10});
        ZZ.roll(s, seq([4, 5, 6])); ZZ.stop(s);
        ZZ.roll(s, seq([2, 3, 4])); ZZ.stop(s);
        ZZ.roll(s, seq([2, 3, 5])); ZZ.stop(s);
        assert.deepEqual(s.tokens, [6, 14, 10], 'Zanzibar : 4 jetons'); assert.equal(s.round.order[0], 1, 'le perdant commence');
        const b = ZZ.create(2); ZZ.roll(b, seq([2, 3, 5])); ZZ.stop(b); ZZ.roll(b, seq([2, 3, 5])); ZZ.stop(b);
        assert.ok(b.round.barrage); assert.deepEqual(b.last.tie, [0, 1]);
        ZZ.roll(b, seq([6, 6, 6])); ZZ.roll(b, seq([2, 3, 4]));
        assert.deepEqual(b.tokens, [9, 11], 'le brelan de la première main ne compte pas : 1 jeton');
        const c = ZZ.create(2); ZZ.roll(c, seq([2, 3, 4])); ZZ.toggleKeep(c, 0); ZZ.roll(c, seq([3, 5])); ZZ.stop(c); ZZ.roll(c, seq([2, 3, 5])); ZZ.stop(c);
        assert.deepEqual(c.tokens, [11, 9], 'même coup : celui qui a lancé moins de fois gagne');
    });
    await t('parties entières, ordinateurs seuls, de 2 à 6 joueurs × 3 niveaux ; les jetons font le compte', () => {
        for (const n of [2, 3, 6]) for (const lv of ['facile', 'moyen', 'difficile']) {
            const s = aiGame(ZZ, Array(n).fill(lv), `zz${n}${lv}`, {tokens: 5});
            assert.ok(s.over); assert.equal(s.tokens[s.winner], 0); assert.equal(s.tokens.reduce((a, b) => a + b, 0), 5 * n);
        }
    });

    console.log('L’ordinateur');
    await t('le niveau difficile bat le facile (poker d’as, cochon à un et deux dés, zanzibar)', () => {
        const pk = duel(PK, 60, {target: 3}), zz = duel(ZZ, 60, {tokens: 10}), p1 = duel(PG, 200, {dice: 1}), p2 = duel(PG, 200, {dice: 2});
        assert.ok(pk > 33, `poker ${pk} / 60`); assert.ok(zz > 40, `zanzibar ${zz} / 60`);
        assert.ok(p1 > 120, `cochon ${p1} / 200`); assert.ok(p2 > 110, `cochon à deux dés ${p2} / 200`);
        console.log(`    (difficile contre facile : poker ${pk}/60, zanzibar ${zz}/60, cochon ${p1}/200, cochon à deux dés ${p2}/200)`);
    });
    await t('les conseils et l’ordinateur difficile gardent ce qui compte (poker : un carré se garde)', () => {
        const s = PK.create(2); PK.roll(s, seq([6, 6, 6, 6, 2]));
        const a = PK.decide(s, 'difficile'); assert.ok(a.stop || (a.keep && a.keep.slice(0, 4).every(Boolean)), JSON.stringify(a));
        const z = ZZ.create(2); ZZ.roll(z, seq([4, 5, 6])); assert.deepEqual(ZZ.decide(z, 'difficile'), {stop: true});
    });

    console.log('🔣 Rébus (moteur)');
    const people = [['Jeanne', 'MAZAUD'], ['Pierre', 'LACOMBE'], ['Marie', 'DURAND'], ['Louis', 'VALOMBRE']].map(([first, last], i) => ({id: i + 1, first, last, name: `${first} ${last}`, btown: i ? 'Lyon' : 'Valence'}))
        .concat([{id: 9, first: 'Zorbak', last: 'QWYXEL', living: true}, {id: 10, first: 'Plimbo', last: 'KRAZUF', priv: true}]);
    const words = MO.words(people, ['last', 'places', 'first'], {min: 3, max: 10});
    await t('existait déjà : la découpe du trésor « Le rébus des prénoms » (ext.L21qb.rebus) est reprise telle quelle', () => {
        const T = global.LCNDA_EXT.L21qb; assert.equal(typeof T.rebus, 'function');
        const r = RB.family({w: 'Durand', l: 'DURAND', kind: 'last', who: ['Marie DURAND']}, L.rng('a'));
        assert.deepEqual(r.pics, T.rebus('Durand', L.rng('a'))); assert.equal(r.type, 'lettres');
        r.pics.forEach((p, i) => { if (p.e) assert.ok(T.PICS['DURAND'[i]].some(([e, w]) => e === p.e && w === p.w), p.w); });
    });
    await t('noms, villages, prénoms de la famille et rébus de tous les jours ; jamais un vivant ni une fiche confidentielle', () => {
        const list = RB.build(words, RB.KINDS, 20, 's1');
        assert.ok(list.some(r => r.kind === 'gen') && list.some(r => r.kind === 'last') && list.some(r => r.kind === 'places'));
        assert.ok(!list.some(r => /QWYXEL|KRAZUF|ZORBAK|PLIMBO/.test(r.l)));
        assert.ok(list.every(r => r.pics.length && r.l === RB.key(r.w)));
        assert.ok(RB.build(words, ['last'], 10, 's').every(r => r.kind === 'last'));
        assert.ok(RB.build([], ['gen'], 10, 's').length === 10); assert.equal(RB.build([], ['last'], 10, 's').length, 0);
        assert.deepEqual(RB.build(words, RB.KINDS, 6, 'z'), RB.build(words, RB.KINDS, 6, 'z'), 'la même graine, les mêmes rébus');
        // les rébus de tous les jours : des sons qui font le mot (chat + eau = château)
        assert.ok(RB.GENERIC.length >= 20); const ch = RB.generic().find(r => r.l === 'CHATEAU'); assert.deepEqual(ch.pics.map(p => p.w), ['chat', 'eau']);
    });
    await t('indices dans l’ordre (le nombre de lettres, puis le mot de chaque dessin) ; points 5 → 1 ; réponse sans accents', () => {
        const r = RB.generic().find(x => x.l === 'PAPILLON');
        assert.deepEqual(RB.hint(r, 1), {kind: 'len', n: 8}); assert.deepEqual(RB.hint(r, 2), {kind: 'pic', i: 0, w: 'papi'}); assert.deepEqual(RB.hint(r, 3), {kind: 'pic', i: 1, w: 'lion'});
        assert.equal(RB.hint(r, 4), null); assert.equal(RB.maxHints(r), 3);
        assert.deepEqual([0, 1, 2, 4, 9].map(RB.points), [5, 4, 3, 1, 1]);
        assert.ok(RB.ok(RB.generic().find(x => x.l === 'CHATEAU'), ' chateau ')); assert.ok(RB.ok({l: 'GLACON'}, 'Glaçon')); assert.ok(!RB.ok(r, 'papillons'));
        let a = 0, b = 0; for (let k = 0; k < 200; k++) { const R = L.rng('ai' + k); a += RB.ai(r, 'facile', 0, R); b += RB.ai(r, 'difficile', 0, R); }
        assert.ok(b > a + 60, `${a} / ${b}`);
    });

    console.log('Traductions');
    const X = require('../scripts/i18n-extract.js'), LANGS = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
    const FILES = ['app-jeu-des2.js', 'app-jeu-rebus.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
    const un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
    await t('chaque texte des nouveaux fichiers, chaque nom, présentation et main a sa traduction dans les 7 langues', () => {
        for (const l of LANGS) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rp = /\bplural\([^,()]*(?:\([^()]*\)[^,()]*)*,\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rp.exec(src))) { const s = un(m[1]); if (!dict[s] || typeof dict[s] !== 'object') miss.push(`${path.basename(f)} pluriel ${s}`); }
                for (const key of ['short', 'label', 'title', 'desc', 'rulesHint', 'namePh', 'eyebrow', 'fieldsTitle']) for (const mm of src.matchAll(new RegExp(key + ": '((?:[^'\\\\]|\\\\.)*)'", 'g'))) if (dict[un(mm[1])] == null) miss.push(un(mm[1]));
            }
            [...PK.CATS, '♦️ Poker d’as', '🐷 Le cochon', '⚀ Zanzibar', '🔣 Rébus des noms et des villages', '🏷 Noms', '📍 Lieux', '👤 Prénoms', '🔊 Rébus de tous les jours'].forEach(x => { if (dict[x] == null) miss.push(x); });
            if (!dict['rébus possible'] || typeof dict['rébus possible'] !== 'object') miss.push('pluriel rébus possible');
            assert.deepEqual(miss, [], `${l} : ${miss.join(' | ')}`);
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-des-rebus-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
    const boot = async page => {
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
    };
    const openPage = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('dr-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('dr-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
        const page = await ctx.newPage(); hook(page, `${lang || 'fr'} ${w}px`);
        await page.goto(base); await boot(page);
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
    const until = (page, fn, arg, timeout = 20000) => page.waitForFunction(typeof fn === 'string' ? new Function(`return (${fn});`) : fn, arg, {timeout});
    const G0 = 'window.LCNDA_JEUX_FAMILLE._games()[0]';
    /** attendre que ce soit à la personne (joueur 0) de jouer */
    const myTurn = page => until(page, `${G0}.s.over || (${G0}.s.round ? ${G0}.s.round.order[${G0}.s.round.idx] === 0 : ${G0}.s.turn === 0) && !!document.querySelector('[data-jdr-roll]')`);
    try {
        const page = await openPage();
        await t('les jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'q421', 'dixmille', 'charades'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('♦️ poker d’as contre l’ordinateur : lancer, garder deux dés, relancer, s’arrêter ; l’ordinateur joue ; reprise après rechargement', async () => {
            await setupOn(page, 'pokerdas'); const g0 = await startGame(page, 'pokerdas'); watch = true;
            assert.equal(g0.cfg.players[1].ai, 'moyen'); assert.equal(g0.s.nd, 5);
            await myTurn(page);
            await page.click('[data-jdr-roll]'); await until(page, `${G0}.s.round.thrown === 1`);
            assert.equal(await page.$$eval('[data-jdr-die]', l => l.length), 5);
            assert.match(await page.textContent('.jdr-table'), /9|10|V|D|R|As/);
            await page.click('[data-jdr-die="0"]'); await page.click('[data-jdr-die="1"]');
            let g = await game(page); assert.deepEqual(g.s.round.keep.slice(0, 2), [true, true]);
            const kept = g.s.round.dice.slice(0, 2);
            await page.click('[data-jdr-roll]'); await until(page, `${G0}.s.round.thrown === 2`);
            g = await game(page); assert.deepEqual(g.s.round.dice.slice(0, 2), kept, 'les dés gardés restent');
            await page.click('[data-jdr-stop]');
            await until(page, `${G0}.s.last || ${G0}.s.roundNo > 1`);
            g = await game(page); assert.ok(g.s.last.hands[0] || g.s.last.tie, 'la manche est jouée');
            await myTurn(page);
            if (shots) await page.screenshot({path: path.join(shots, 'pokerdas.png'), fullPage: true});
            const id = g.id, before = JSON.stringify((await game(page)).s);
            await page.reload(); await boot(page); await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jdr-pokerdas');
            assert.equal(JSON.stringify((await game(page)).s), before);
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /Full/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            watch = false;
        });
        await t('🐷 le cochon à deux dés : lancer, puis marquer ; l’ordinateur joue son tour', async () => {
            await setupOn(page, 'cochon'); await page.click('[data-jf-seg="dice"][data-v="2"]'); await page.click('[data-jf-seg="target"][data-v="50"]');
            const g0 = await startGame(page, 'cochon'); watch = true;
            assert.equal(g0.s.nd, 2); assert.equal(g0.s.target, 50);
            let held = false;
            for (let k = 0; k < 12 && !held; k++) {
                await myTurn(page); if ((await game(page)).s.over) break;
                await page.click('[data-jdr-roll]'); await page.waitForTimeout(60);
                const g = await game(page);
                if (g.s.turn === 0 && g.s.T > 0 && await page.$('[data-jdr-hold]:not([disabled])')) {
                    const T = g.s.T, sc = g.s.scores[0]; await page.click('[data-jdr-hold]');
                    await until(page, `${G0}.s.scores[0] === ${sc + T} || ${G0}.s.over`); assert.ok((await game(page)).s.log.some(e => e.p === 0 && e.pts === T)); held = true;
                }
            }
            assert.ok(held, 'au moins un tour marqué');
            await until(page, `${G0}.s.turn === 0 || ${G0}.s.over`);
            assert.ok((await game(page)).s.log.some(e => e.p === 1), 'l’ordinateur a joué');
            if (shots) await page.screenshot({path: path.join(shots, 'cochon.png'), fullPage: true});
            watch = false;
        });
        await t('⚀ zanzibar à trois (deux ordinateurs) : un tour complet ; les jetons passent du meilleur au moins bon', async () => {
            await setupOn(page, 'zanzibar'); await page.click('[data-jf-padd]');
            const g0 = await startGame(page, 'zanzibar'); watch = true;
            assert.deepEqual(g0.s.tokens, [10, 10, 10]);
            await myTurn(page); await page.click('[data-jdr-roll]'); await page.click('[data-jdr-stop]');
            await until(page, `${G0}.s.log.length >= 1`, null, 30000);
            const g = await game(page); assert.equal(g.s.tokens.reduce((a, b) => a + b, 0), 30); assert.ok(g.s.tokens.some(x => x !== 10));
            assert.match(await page.textContent('.jp-panel'), /donne/);
            if (shots) await page.screenshot({path: path.join(shots, 'zanzibar.png'), fullPage: true});
            watch = false;
        });
        await t('🔣 rébus : une erreur, un indice, puis la bonne réponse (4 points), ↶ ; jamais un vivant ni une fiche confidentielle', async () => {
            await setupOn(page, 'rebus'); assert.match(await page.textContent('.jf-rebus'), /Le rébus des prénoms/);
            const g0 = await startGame(page, 'rebus'); watch = true;
            assert.ok(g0.list.length === 5); assert.ok(!g0.list.some(x => /QWYXEL|KRAZUF|ZORBAK|PLIMBO/.test(x.l)));
            assert.ok(g0.list.some(x => x.kind === 'gen') && g0.list.some(x => x.kind !== 'gen'));
            assert.ok(await page.$('.jrb-card .jrb-pic'));
            await page.fill('[data-jrb-form] input', 'pas ça'); await page.click('[data-jrb-form] [type=submit]');
            assert.equal((await game(page)).tries, 1);
            await page.click('[data-jrb-hint]'); assert.equal((await game(page)).hints, 1); assert.ok(await page.$('.jrb-card .jmo-word'));
            await page.click('[data-jrb-hint]'); assert.equal((await game(page)).hints, 2);
            assert.equal(await page.$eval('.jrb-pic small', e => e.textContent.trim()), g0.list[0].pics.find(p => p.e).w, 'le mot du premier dessin');
            await page.click('[data-jp-undo]'); await until(page, `${G0}.hints === 1`);
            await page.fill('[data-jrb-form] input', g0.list[0].w.toLowerCase()); await page.click('[data-jrb-form] [type=submit]');
            await until(page, `${G0}.phase === 'done'`); assert.equal((await game(page)).scores[0], 4);
            await page.click('[data-jp-undo]'); await until(page, `${G0}.phase === 'ask' && ${G0}.scores[0] === 0`);
            await page.click('[data-jrb-give]'); await until(page, `${G0}.phase === 'done'`);
            await page.click('[data-jrb-next]'); await until(page, `${G0}.k === 1`);
            if (shots) await page.screenshot({path: path.join(shots, 'rebus.png'), fullPage: true});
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
                    if (k !== 'rebus') { await myTurn(page); await page.click('[data-jdr-roll]'); await page.waitForTimeout(100); }
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
            // le poker d'as à six joueurs
            await page.click('[data-jf-new]'); await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]')); await setupOn(page, 'pokerdas');
            for (let k = 0; k < 4; k++) await page.click('[data-jf-padd]');
            await startGame(page, 'pokerdas'); await myTurn(page); await page.click('[data-jdr-roll]');
            const o3 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o3 <= 1, `poker à six : ${o3}px de trop`);
        });
        await page.context().close();
        await t('en anglais : les préparations et parties n’ont presque plus de français', async () => {
            const RR = require('../scripts/i18n-remaining.js'), isFr = RR.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jrb-pics, .jmo-word';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of KEYS) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                await setupOn(en, k); let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await startGame(en, k); await en.waitForTimeout(400);
                if (k !== 'rebus') { await myTurn(en); await en.click('[data-jdr-roll]'); }
                left = (await texts()).filter(isFr).filter(s => !/Joueur \d/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p, dialog[open] .jp-rules td', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
            }
            assert.deepEqual(bad, {}, JSON.stringify(bad, null, 1));
            await en.click('[data-jf-new]'); await en.waitForSelector('select[name="variant"]');
            assert.match(await en.$eval('select[name="variant"]', s => [...s.options].map(o => o.textContent).join('|')), /Poker dice.*Pig.*Zanzibar.*Rebuses/s);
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
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); if (k !== 'rebus') { await myTurn(kp); await kp.click('[data-jdr-roll]'); } }
                await kp.click('[data-jrb-give]').catch(() => {});
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
