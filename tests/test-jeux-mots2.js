'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test du groupe « mots 2 » : 🔤 Le mot le plus long, 🅰️ Petit bac des ancêtres, 🧩 Charades des noms et des villages,
 * et les mots de tous les jours du 🔎 Mot mystère (mots mêlés à l'écran).
 *     node tests/test-jeux-mots2.js          (SHOTS=dossier pour garder des captures ; NO_BROWSER=1 pour le moteur seul)
 * 1. Le moteur sans écran (require) : tirage (assez de voyelles et de consonnes), mots possibles trouvés dans le dictionnaire libre,
 *    jugement d'un mot, l'ordinateur « difficile » trouve le plus long ; petit bac (idées par lettre, avis, 2 points / 1 point) ;
 *    charades (la découpe du trésor, indices dans l'ordre, points) ; listes de mots de tous les jours ; les colonnes du trésor exposées.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : une partie de chaque (tirage, mot validé, ↶, reprise après
 *    rechargement ; deux joueurs qui écrivent chacun leur tour puis valident ; charade avec erreur, indice et bonne réponse ; mots
 *    mêlés « mots de tous les jours »), les noms de l'arbre comptent (jamais un vivant ni une fiche confidentielle), aucun POST,
 *    390 px clair et sombre sans débordement, anglais, mode consultation (kiosque), aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

// les charades et les mots de l'arbre s'appuient sur les aides des trésors (window.LCNDA_EXT) : on les charge comme dans l'app
global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/heritage-tresors-lot25.js');
require('../assets/js/heritage-tresors-lot21quater-b.js');
const MO = require('../assets/js/app-jeu-mots-moteur.js');
const G = require('../assets/js/app-jeu-plateau3-mots-moteur.js');
const E = require('../assets/js/app-jeu-mots3-moteur.js');
const DICT = G.buildTrie(G.parseDico(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'assets', 'dico', 'fr-mots.txt.gz'))).toString('utf8')));
const isWord = w => G.hasWord(DICT, w);

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const KEYS = ['motlong', 'petitbac', 'charades', 'motmystere'];

(async () => {
    console.log('🔤 Le mot le plus long (moteur)');
    await t('tirage : jamais moins de 3 voyelles ni de 3 consonnes ; voyelle refusée quand il faut des consonnes', () => {
        for (const n of [8, 9, 10]) for (let k = 0; k < 40; k++) {
            const s = E.longAuto('', n, L.rng('t' + n + k)), v = [...s].filter(ch => 'AEIOUY'.includes(ch)).length;
            assert.equal(s.length, n); assert.ok(v >= 3 && n - v >= E.longLimits(n).minC, s);
        }
        assert.deepEqual(E.longCan('AEIOUY', 9), {v: false, c: true});
        assert.equal(E.longDraw('AEIOUY', 9, 'v', Math.random), 'AEIOUY', 'refusé');
        assert.deepEqual(E.longCan('BCDFGH', 9), {v: true, c: false});
    });
    await t('les mots possibles : dans le dictionnaire, avec les lettres du tirage, du plus long au plus court', () => {
        const list = E.longWords(DICT, 'MAISONRET');
        assert.ok(list.length > 50); assert.ok(list.every(w => E.canMake(w, 'MAISONRET') && isWord(w)));
        for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].length >= list[i].length);
        assert.ok(list.includes('MAISON')); assert.ok(list[0].length >= 8, list[0]);
        assert.ok(E.longWords(DICT, 'ZZZZQQQXK').length === 0 || E.longWords(DICT, 'ZZZZQQQXK').every(w => isWord(w)));
        assert.ok(E.longWords(null, 'MAZAUDERT', {extra: ['Mazaud']}).includes('MAZAUD'), 'les noms de l’arbre en plus');
    });
    await t('juger un mot : lettres, dictionnaire, noms de la famille ; points = longueur, le double avec toutes les lettres', () => {
        assert.deepEqual(E.longJudge('maison', 'MAISONRET', isWord), {w: 'MAISON', ok: true, why: '', pts: 6, fam: false});
        assert.equal(E.longJudge('maisons', 'MAISONRET', isWord).why, 'lettres');
        assert.equal(E.longJudge('', 'MAISONRET', isWord).why, 'vide');
        assert.equal(E.longJudge('tsoinmar', 'MAISONRET', isWord).why, 'inconnu');
        const f = E.longJudge('Mazaud', 'MAZAUDERT', isWord, w => w === 'MAZAUD'); assert.ok(f.ok && f.fam);
        assert.equal(E.longScore('ABCDEFGH', 8), 16); assert.equal(E.longScore('ABC', 8), 3);
    });
    await t('l’ordinateur : difficile = un des plus longs ; facile = plus court ; le difficile bat le facile', () => {
        let wins = 0;
        for (let k = 0; k < 20; k++) {
            const R = L.rng('ai' + k), s = E.longAuto('', 9, R), list = E.longWords(DICT, s);
            const d = E.longAi(list, 'difficile', R), f = E.longAi(list, 'facile', R);
            assert.equal(d.length, list[0].length); if (d.length > f.length) wins++;
        }
        assert.ok(wins >= 15, `${wins} / 20`);
        assert.equal(E.longAi([], 'moyen', Math.random), '');
    });

    console.log('🅰️ Petit bac (moteur)');
    await t('les colonnes du trésor sont exposées (ext.L21qb.BAC) et ce sont celles du moteur', () => {
        const B = global.LCNDA_EXT.L21qb.BAC; assert.deepEqual(B.map(x => x[0]), E.BAC_KEYS); assert.ok(typeof B[0][1] === 'string');
    });
    await t('des idées pour chaque lettre tirée (la famille d’abord) ; l’ordinateur répond plus ou moins selon son niveau', () => {
        for (const l of E.BAC_LETTERS) { const id = E.bacIdeas(l); assert.ok(E.BAC_KEYS.filter(k => id[k].length).length >= 3, l); }
        const id = E.bacIdeas('M', {prenom: ['Marthe'], lieu: ['Montbrison']});
        assert.deepEqual(id.prenom[0], {w: 'Marthe', fam: true}); assert.ok(id.lieu.some(o => o.w === 'Montbrison' && o.fam));
        assert.ok(Object.values(id).flat().every(o => E.key(o.w)[0] === 'M'));
        let a = 0, b = 0;
        for (let k = 0; k < 30; k++) { const R = L.rng('b' + k); a += Object.values(E.bacAi(E.bacIdeas('P'), E.BAC_KEYS, 'facile', R)).filter(Boolean).length; b += Object.values(E.bacAi(E.bacIdeas('P'), E.BAC_KEYS, 'difficile', R)).filter(Boolean).length; }
        assert.ok(b > a + 30, `${a} / ${b}`);
    });
    await t('l’avis de l’ordinateur (connu, à vérifier, mauvaise lettre, vide) et les points : 2 seul, 1 à plusieurs, 0 refusé', () => {
        const id = E.bacIdeas('C');
        assert.equal(E.bacCheck('Chèvre', 'C', 'animal', id), 'connu');
        assert.equal(E.bacCheck('crocodile', 'C', 'animal', id, isWord), 'connu', 'dans le dictionnaire');
        assert.equal(E.bacCheck('Cxqzw', 'C', 'animal', id, isWord), 'doute');
        assert.equal(E.bacCheck('vache', 'C', 'animal', id), 'lettre');
        assert.equal(E.bacCheck('  ', 'C', 'animal', id), 'vide');
        const r = E.bacScore([{animal: 'Chèvre', plat: 'Crêpe'}, {animal: 'chevre', plat: 'Clafoutis'}, {animal: 'Cochon', plat: 'Cake'}], [{animal: true, plat: true}, {animal: true, plat: true}, {animal: true, plat: false}], ['animal', 'plat']);
        assert.deepEqual(r.total, [3, 3, 2]); assert.deepEqual(r.pts[2], {animal: 2, plat: 0});
    });

    console.log('🧩 Charades (moteur)');
    const people = [['Jeanne', 'MAZAUD'], ['Pierre', 'LACOMBE'], ['Marie', 'DURAND'], ['Louis', 'VALOMBRE']].map(([first, last], i) => ({id: i + 1, first, last, name: `${first} ${last}`, btown: i ? 'Lyon' : 'Valence'}))
        .concat([{id: 9, first: 'Zorbak', last: 'QWYXEL', living: true}, {id: 10, first: 'Plimbo', last: 'KRAZUF', priv: true}]);
    await t('la découpe du trésor (X.charade) : charades avec au moins une devinette ; jamais un vivant ni une fiche confidentielle', () => {
        const list = E.chaBuild(MO.words(people, ['last', 'places', 'first'], {min: 4}), 20, 's1');
        assert.ok(list.length >= 3); assert.ok(list.every(c => c.lines.length >= 2 && c.lines.some(x => x[1])));
        assert.ok(!list.some(c => /QWYXEL|KRAZUF|ZORBAK|PLIMBO/.test(c.l)));
        const la = list.find(c => c.l === 'LACOMBE'); assert.ok(la); assert.equal(la.lines[0][1], global.LCNDA_EXT.L25.charade({w: 'Lacombe'}).lines[0][1]);
        assert.deepEqual(E.chaBuild(MO.words(people, ['last'], {min: 4}), 2, 's1').length, 2);
    });
    await t('indices dans l’ordre (lettres, première lettre, syllabes) ; points 5 → 1 ; réponse sans accents ni majuscules', () => {
        const c = E.chaBuild(MO.words(people, ['last'], {min: 4}), 10, 'x').find(x => x.l === 'DURAND');
        assert.deepEqual(E.chaHint(c, 1), {kind: 'len', n: 6}); assert.deepEqual(E.chaHint(c, 2), {kind: 'first', l: 'D'});
        assert.equal(E.chaHint(c, 3).kind, 'syl'); assert.equal(E.chaHint(c, E.chaMaxHints(c) + 1), null);
        assert.deepEqual([0, 1, 2, 4, 9].map(E.chaPoints), [5, 4, 3, 1, 1]);
        assert.ok(E.chaOk(c, ' durand ')); assert.ok(E.chaOk({l: 'VALENCE'}, 'Valencé')); assert.ok(!E.chaOk(c, 'Durant'));
    });

    console.log('🔎 Mots mêlés : mots de tous les jours');
    await t('les thèmes : des mots sans doublon, au format des mots de l’arbre ; la grille du mot mystère s’en sert', () => {
        for (const th of E.THEMES) { const l = E.themeWords(th, {min: 3, max: 12}); assert.ok(l.length >= 25, th); assert.equal(new Set(l.map(x => x.l)).size, l.length); assert.ok(l.every(x => /^[A-Z]+$/.test(x.l) && x.kind === 'theme')); }
        const b = MO.wsBuild(E.themeWords('animal', {min: 3, max: 10}), 10, 'moyen', 'z');
        assert.ok(b.placed.length >= 6); assert.ok(b.placed.every(p => p.kind === 'theme'));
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-mots2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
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
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('m2-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); sessionStorage.setItem('m2-set', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} }, lang);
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
    const G0 = 'window.LCNDA_JEUX_FAMILLE._games()[0]';
    /** changer la partie en cours puis la rouvrir */
    const patch = async (page, fn, arg) => {
        const id = (await game(page)).id;
        await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]');
        await page.evaluate(([f, a]) => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; new Function('g', 'a', f)(g, a); window.LCNDA_JEUX_FAMILLE._write(g); }, [fn, arg]);
        await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('[data-jf-play] .jp-bar');
    };
    try {
        const page = await openPage();
        await t('les jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            [...KEYS, 'motsgrille', 'pendu'].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('🔤 mot le plus long contre l’ordinateur : tirer, écrire un mot, il est vérifié, l’ordinateur répond et montre les meilleurs mots ; ↶ ; reprise', async () => {
            await setupOn(page, 'motlong'); await page.click('[data-jf-seg="rounds"][data-v="3"]');
            const g0 = await startGame(page, 'motlong'); watch = true;
            assert.equal(g0.cfg.players[1].ai, 'moyen');
            for (let k = 0; k < 3; k++) await page.click('[data-j3-pick="v"]');
            await page.click('[data-j3-pick="c"]');
            assert.equal((await game(page)).letters.length, 4);
            await page.click('[data-jp-undo]'); await until(page, `${G0}.letters.length === 3`);
            await page.click('[data-j3-auto]'); await until(page, `${G0}.phase === 'think'`);
            const letters = (await game(page)).letters; assert.equal(letters.length, 9);
            const word = await page.evaluate(async ls => { const d = await window.LCNDA_MOTS_GRILLE.loadDict(); return window.LCNDA_MOTS3.longWords(d, ls).find(w => w.length >= 3); }, letters);
            assert.ok(word, 'un mot possible');
            // écrire en touchant les lettres
            for (const ch of word) await page.click(`.jm3-tiles [data-j3-t="${ch}"]:not(.is-used)`);
            assert.equal(await page.inputValue('[data-j3-word] input'), word);
            await page.click('[data-j3-word] [type=submit]');
            await until(page, `${G0}.phase === 'reveal'`);
            const g = await game(page);
            assert.deepEqual([g.res[0].ok, g.res[0].pts], [true, E.longScore(word, 9)]);
            assert.ok(g.res[1].w.length >= 2 && g.res[1].ok, 'l’ordinateur a un mot');
            assert.ok(g.best.length >= 1 && g.best[0].w.length >= word.length);
            assert.ok(await page.$('.jm3-best .jm3-chip')); assert.match(await page.textContent('.jp-panel'), /an-array-of-french-words/);
            await page.click('[data-jp-undo]'); await until(page, `${G0}.phase === 'think' && ${G0}.scores[0] === 0`);
            await page.fill('[data-j3-word] input', word.toLowerCase()); await page.click('[data-j3-word] [type=submit]');
            await until(page, `${G0}.phase === 'reveal'`);
            await page.click('[data-j3-next]'); await until(page, `${G0}.m === 1 && ${G0}.phase === 'draw'`);
            const id = (await game(page)).id;
            await page.reload(); await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('motlong'));
            await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector(`[data-jf-open="${id}"]`); await page.click(`[data-jf-open="${id}"]`); await page.waitForSelector('.jm3-tiles'); // manche 2 : l’ordinateur tire
            assert.equal((await game(page)).m, 1);
            await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), /voyelle/);
            await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]'));
            if (shots) await page.screenshot({path: path.join(shots, 'motlong.png'), fullPage: true});
            watch = false;
        });
        await t('🔤 les noms de l’arbre comptent (option) ; jamais un vivant ni une fiche confidentielle', async () => {
            await patch(page, 'g.letters = "MAZAUDERT"; g.phase = "think"; g.left = -1; g.answers = [null, null];');
            await page.waitForSelector('[data-j3-word]'); await page.fill('[data-j3-word] input', 'Mazaud'); await page.click('[data-j3-word] [type=submit]');
            await until(page, `${G0}.phase === 'reveal'`);
            let g = await game(page); assert.ok(g.res[0].ok, JSON.stringify(g.res[0])); assert.ok(g.res[0].pts === 6);
            await patch(page, 'g.letters = "QWYXELAIR"; g.phase = "think"; g.left = -1; g.res = null;');
            await page.waitForSelector('[data-j3-word]'); await page.fill('[data-j3-word] input', 'QWYXEL'); await page.click('[data-j3-word] [type=submit]');
            await until(page, `${G0}.phase === 'reveal'`);
            g = await game(page); assert.deepEqual([g.res[0].ok, g.res[0].why], [false, 'inconnu']);
        });
        await t('🅰️ petit bac à deux : chacun écrit caché, l’ordinateur donne son avis et ses idées, on valide, 1 point chacun pour la même réponse', async () => {
            await setupOn(page, 'petitbac'); await page.click('[data-jf-seg="secs"][data-v="0"]');
            const g0 = await startGame(page, 'petitbac'); watch = true;
            assert.equal(g0.cfg.cats.length, 6);
            await page.click('[data-j3-draw]'); const letter = (await game(page)).letter; assert.match(letter, /^[A-Z]$/);
            assert.match(await page.textContent('.jmo-pass'), /Joueur 1/);
            await page.click('[data-j3-go]');
            assert.equal(await page.$$eval('[data-j3-bac] input', l => l.length), 6);
            assert.match(await page.textContent('[data-j3-bac]'), /Un prénom/);
            await page.fill('[data-j3-bac] input[name="prenom"]', letter + 'ugénie'); await page.fill('[data-j3-bac] input[name="objet"]', 'Zut');
            await page.click('[data-jp-hint]'); assert.equal((await game(page)).hintsLeft, 2);
            await page.click('[data-j3-bac] [type=submit]');
            await page.waitForSelector('[data-j3-go]'); assert.match(await page.textContent('.jmo-pass'), /Joueur 2/);
            assert.equal(await page.$('[data-j3-bac]'), null, 'les réponses du premier sont cachées');
            await page.click('[data-j3-go]'); await page.fill('[data-j3-bac] input[name="prenom"]', letter + 'UGENIE'); await page.click('[data-j3-bac] [type=submit]');
            await until(page, `${G0}.phase === 'check'`);
            let g = await game(page);
            assert.equal(g.auto[0].objet, 'lettre'); assert.equal(g.valid[0].objet, false);
            assert.ok(g.valid[0].prenom && g.valid[1].prenom);
            assert.ok(await page.$('.jm3-col .jf-small'), 'les idées de l’ordinateur');
            await page.click('[data-j3-v="0"][data-k="objet"]'); assert.equal((await game(page)).valid[0].objet, true);
            await page.click('[data-j3-v="0"][data-k="objet"]');
            await page.click('[data-j3-count]'); await until(page, `${G0}.phase === 'score'`);
            g = await game(page); assert.equal(g.pts[0].prenom, 1); assert.equal(g.pts[1].prenom, 1); assert.equal(g.pts[0].objet, 0);
            await page.click('[data-jp-undo]'); await until(page, `${G0}.phase === 'check'`);
            if (shots) await page.screenshot({path: path.join(shots, 'petitbac.png'), fullPage: true});
            watch = false;
        });
        await t('🧩 charades : une erreur, un indice, puis la bonne réponse (4 points) ; jamais un vivant ni une fiche confidentielle', async () => {
            await setupOn(page, 'charades'); const g0 = await startGame(page, 'charades'); watch = true;
            assert.ok(g0.list.length >= 2); assert.ok(!g0.list.some(c => /QWYXEL|KRAZUF|ZORBAK|PLIMBO/.test(c.l)));
            assert.match(await page.textContent('.jm3-card'), /Mon premier/); assert.match(await page.textContent('.jm3-card'), /Mon tout/);
            await page.fill('[data-j3-cha] input', 'pas ça'); await page.click('[data-j3-cha] [type=submit]');
            assert.equal((await game(page)).tries, 1);
            await page.click('[data-j3-hint]'); assert.equal((await game(page)).hints, 1); assert.ok(await page.$('.jm3-card .jmo-word'));
            await page.fill('[data-j3-cha] input', g0.list[0].w.toLowerCase()); await page.click('[data-j3-cha] [type=submit]');
            await until(page, `${G0}.phase === 'done'`); assert.equal((await game(page)).scores[0], 4);
            await page.click('[data-jp-undo]'); await until(page, `${G0}.phase === 'ask' && ${G0}.scores[0] === 0`);
            await page.click('[data-j3-give]'); await until(page, `${G0}.phase === 'done'`);
            await page.click('[data-j3-next]'); await until(page, `${G0}.k === 1`);
            if (shots) await page.screenshot({path: path.join(shots, 'charades.png'), fullPage: true});
            watch = false;
        });
        await t('🔎 mots mêlés à l’écran (le mot mystère) avec des mots de tous les jours : thème des animaux de la ferme', async () => {
            await setupOn(page, 'motmystere'); await page.click('[data-jf-seg="src"][data-v="theme"]'); await page.click('[data-jf-seg="theme"][data-v="animal"]');
            const g = await startGame(page, 'motmystere');
            assert.ok(g.placed.length >= 4); assert.ok(g.placed.every(p => p.kind === 'theme'));
            const animals = new Set(E.themeWords('animal').map(x => x.l)); assert.ok(g.placed.every(p => animals.has(p.l)));
            assert.match(await page.textContent('.jmo-list'), /Mots de tous les jours/);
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
                    if (k === 'motlong') { await page.click('[data-j3-auto]'); await page.waitForSelector('[data-j3-word]'); }
                    if (k === 'petitbac') { await page.click('[data-j3-draw]'); await page.click('[data-j3-go]'); }
                    const o2 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o2 <= 1, `${theme} ${k} partie : ${o2}px de trop`);
                    if (shots) await page.screenshot({path: path.join(shots, `${k}-390-${theme}.png`), fullPage: true});
                }
            }
            // le petit bac à six au moment de valider
            await page.click('[data-jf-new]'); await page.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]')); await setupOn(page, 'petitbac');
            for (let k = 0; k < 4; k++) await page.click('[data-jf-padd]');
            await startGame(page, 'petitbac');
            await patch(page, 'g.letter = "M"; g.phase = "write"; g.wTurn = 5; g.answers = g.answers.map(() => ({prenom: "Marguerite-Joséphine-Amélie", lieu: "Montbrison"}));');
            await page.click('[data-j3-go]'); await page.click('[data-j3-bac] [type=submit]'); await page.waitForSelector('[data-j3-count]');
            const o3 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(o3 <= 1, `petit bac à six : ${o3}px de trop`);
            if (shots) await page.screenshot({path: path.join(shots, 'petitbac-6-390.png'), fullPage: true});
        });
        await page.context().close();
        await t('en anglais : les préparations et parties n’ont presque plus de français', async () => {
            const RR = require('../scripts/i18n-remaining.js'), isFr = RR.make('en'), en = await openPage({lang: 'en'}), bad = {};
            const texts = () => en.evaluate(() => {
                const el = document.querySelector('.goose-page')?.parentElement || document.querySelector('main'), out = new Set();
                const skip = '[data-i18n-off], script, style, textarea, svg, .jf-player input, .side-button strong, .ui-avatar, .jp-pl-n, .jm3-tiles, .jm3-chip, .jm3-ans, .jm3-syl, .jmo-grid, .jmo-list li, .jm3-best';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                el.querySelectorAll('select option').forEach(o => out.add(o.textContent.trim()));
                return [...out];
            });
            for (const k of KEYS) {
                await en.evaluate(() => localStorage.setItem('lcnda-jeux-famille-v1', '[]'));
                await setupOn(en, k); let left = (await texts()).filter(isFr).filter(s => !/Joueur|Player/.test(s)); if (left.length > 4) bad[`préparation ${k}`] = left;
                await startGame(en, k); await en.waitForTimeout(400);
                if (k === 'petitbac') { await en.click('[data-j3-draw]'); await en.click('[data-j3-go]'); }
                left = (await texts()).filter(isFr).filter(s => !/Joueur \d/.test(s)); if (left.length > 2) bad[`partie ${k}`] = left;
                await en.click('[data-jp-rules]'); await en.waitForSelector('dialog[open] .jp-rules'); const rl = (await en.$$eval('dialog[open] .jp-rules li, dialog[open] .jp-rules p', l => l.map(x => x.textContent.trim()))).filter(isFr); if (rl.length) bad[`règles ${k}`] = rl;
                await en.click('dialog[open] [data-h-close]'); await en.waitForFunction(() => !document.querySelector('dialog[open]'));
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
                for (const k of KEYS) { await setupOn(kp, k); await startGame(kp, k); }
                await kp.click('[data-j3-give]').catch(() => {});
                await kp.click('[data-jf-open]'); await kp.waitForTimeout(300);
                assert.deepEqual(posts, []);
                watch = false;
            } finally { await kp.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null)); await kp.context().close(); }
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}
