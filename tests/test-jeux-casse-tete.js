'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 casse-tête solo de la page Jeu : ▦ Logimages, 🧮 Sudoku, ⚪ Solitaire à billes, 🗼 Tours de Hanoï, 💡 Interrupteurs.
 *     node tests/test-jeux-casse-tete.js          (SHOTS=dossier pour garder des captures, NOBROWSER=1 pour la partie Node seule)
 * 1. Les moteurs sans écran (require) : logimages (nombres d'une ligne, logique d'une ligne, chaque dessin se résout sans deviner et
 *    n'a qu'une solution, motifs au hasard, gagné, conseil) ; sudoku (le générateur repris du trésor « sudoku des portraits » : une
 *    seule solution en 4, 6 et 9, mêmes grilles qu'avant pour le trésor ; doublons, notes, conseil) ; solitaire (plateaux de 33 et
 *    37 trous, sauts, ↶, fin, une suite gagnante trouvée et rejouée) ; Hanoï (règles, minimum 2ⁿ − 1 en suivant le conseil depuis
 *    n'importe où) ; interrupteurs (voisines, grilles toujours solubles, solution la plus courte). Chaque texte a sa traduction.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 5 jeux dans « Jeu ▾ », une partie de chacun
 *    gagnée à la souris ou au clavier (↶, 💡, règles, record), prénoms de la lignée sur les disques (jamais un vivant), partie
 *    gardée et reprise, aucun POST, kiosque, 390 px clair et sombre sans débordement, anglais, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

// le sudoku reprend le générateur du trésor « Le sudoku des portraits » (window.LCNDA_EXT.L21qb) : on le charge comme dans l'app
global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
require('../assets/js/heritage-tresors-lot21quater-b.js');
const C = require('../assets/js/app-jeu-casse-tete-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

(async () => {
    console.log('▦ Logimages (moteur)');
    const G = C.logi;
    await t('les nombres d’une ligne ; la logique d’une ligne trouve les cases sûres (et voit une ligne impossible)', () => {
        assert.deepEqual(G.clueOf([1, 1, 0, 1, 0, 0, 1, 1, 1]), [2, 1, 3]); assert.deepEqual(G.clueOf([0, 0]), []);
        assert.deepEqual(G.lineSolve([5], Array(5).fill(-1)), [1, 1, 1, 1, 1]);
        assert.deepEqual(G.lineSolve([3], Array(5).fill(-1)), [-1, -1, 1, -1, -1], 'le milieu d’un bloc de 3 sur 5');
        assert.deepEqual(G.lineSolve([2, 2], Array(5).fill(-1)), [1, 1, 0, 1, 1]);
        assert.deepEqual(G.lineSolve([], [-1, -1, -1]), [0, 0, 0]);
        assert.deepEqual(G.lineSolve([1], [-1, 1, -1, -1]), [0, 1, 0, 0]);
        assert.equal(G.lineSolve([3], [-1, 0, -1, -1]), null, 'un bloc de 3 ne tient pas');
    });
    await t('chaque dessin (5, 10 et 15) se résout ligne par ligne, sans deviner, et n’a qu’une solution ; les motifs au hasard aussi', () => {
        assert.deepEqual(G.SIZES.map(n => G.PICS.filter(p => p.n === n).length >= 2), [true, true, true]);
        for (const p of G.PICS) {
            assert.equal(p.px.length, p.n * p.n, p.name);
            const {rows, cols} = G.cluesOf(p.px, p.n), r = G.logicSolve(rows, cols);
            assert.ok(r.solved, `${p.n} ${p.name} se résout`); assert.deepEqual(r.grid, p.px, `${p.n} ${p.name} : une seule solution`);
        }
        let solved = 0;
        for (const n of G.SIZES) for (let k = 0; k < 6; k++) { const s = G.create(n, L.rng(`m${n}${k}`), 'motif'); assert.equal(s.name, 'Motif'); if (G.logicSolve(s.rows, s.cols).solved) solved++; }
        assert.ok(solved >= 16, `${solved} / 18`);
        assert.deepEqual(G.create(10, L.rng('a'), 'dessin').px, G.create(10, L.rng('a'), 'dessin').px, 'même graine, même image');
    });
    await t('gagné quand les nombres collent ; cases fausses ; le conseil corrige puis avance jusqu’à la fin', () => {
        const s = G.create(5, L.rng('w'), 'dessin');
        assert.equal(G.won(s), false); s.cells = s.px.map(v => (v ? 1 : 2)); assert.equal(G.won(s), true);
        s.cells[0] = s.px[0] ? 2 : 1; assert.equal(G.won(s), false); assert.deepEqual(G.wrong(s), [0]);
        const h = G.hint(s); assert.equal(h.i, 0); assert.equal(h.wrong, true);
        const u = G.create(10, L.rng('h'), 'dessin'); let k = 0;
        while (!G.won(u) && k++ < 200) { const x = G.hint(u); assert.ok(x); assert.equal(x.v === 1, !!u.px[x.i], 'le conseil est juste'); u.cells[x.i] = x.v; }
        assert.ok(G.won(u)); assert.ok(k <= 100, `${k} conseils`);
    });

    console.log('🧮 Sudoku (moteur)');
    const S = C.sudo;
    const unique = (n, bh, bw, puz) => { // compte les solutions (jusqu'à 2), indépendamment du générateur
        const g = puz.slice(); const okv = (i, v) => { const r = Math.floor(i / n), c = i % n; for (let k = 0; k < n; k++) if (g[r * n + k] === v || g[k * n + c] === v) return false; const r0 = r - r % bh, c0 = c - c % bw; for (let a = 0; a < bh; a++) for (let b = 0; b < bw; b++) if (g[(r0 + a) * n + c0 + b] === v) return false; return true; };
        const go = () => { let best = -1, bl = null; for (let i = 0; i < n * n; i++) if (g[i] < 0) { const l = []; for (let v = 0; v < n; v++) if (okv(i, v)) l.push(v); if (!bl || l.length < bl.length) { best = i; bl = l; } } if (best < 0) return 1; let t2 = 0; for (const v of bl) { g[best] = v; t2 += go(); g[best] = -1; if (t2 > 1) break; } return t2; };
        return go();
    };
    await t('le générateur du trésor, repris : 4 × 4, 6 × 6 et 9 × 9, grilles justes, une seule solution, moins d’indices aux niveaux durs', () => {
        for (const n of [4, 6, 9]) {
            const counts = {};
            for (const lvl of ['facile', 'moyen', 'difficile']) {
                const t0 = Date.now(), s = S.create(n, lvl, L.rng(`${n}${lvl}`));
                assert.ok(Date.now() - t0 < 1500, `${n} ${lvl} rapide`);
                assert.equal(s.n, n); assert.equal(s.bh * s.bw, n);
                for (let i = 0; i < n * n; i++) assert.equal(S.peers(s, i).some(j => s.sol[j] === s.sol[i]), false, 'solution juste');
                s.v.forEach((v, i) => { if (v >= 0) assert.equal(v, s.sol[i]); });
                assert.equal(unique(n, s.bh, s.bw, s.v), 1, `${n} ${lvl} : une seule solution`);
                counts[lvl] = s.given.reduce((a, b) => a + b, 0);
            }
            assert.ok(counts.facile >= counts.moyen && counts.moyen >= counts.difficile, `${n} : ${JSON.stringify(counts)}`);
        }
        assert.equal(typeof global.LCNDA_EXT.L21qb.sudoku, 'function', 'le trésor garde son sudoku des portraits');
        const old = global.LCNDA_EXT.L21qb.sudokuCore(4, L.rng('t'), {keep: 5}); assert.equal(old.puz.flat().filter(v => v >= 0).length >= 4, true);
    });
    await t('poser, effacer, notes (effacées autour d’un chiffre posé), doublons, faux, conseil jusqu’à la fin', () => {
        const s = S.create(4, 'facile', L.rng('p')), i = s.given.indexOf(0), wrongV = (s.sol[i] + 1) % 4;
        assert.equal(S.set(s, s.given.indexOf(1), 0), false, 'une case donnée ne change pas');
        const j = S.peers(s, i).find(x => !s.given[x]);
        S.note(s, j, s.sol[i]); assert.ok(s.notes[j] & (1 << s.sol[i]));
        S.set(s, i, s.sol[i]); assert.equal(s.notes[j] & (1 << s.sol[i]), 0, 'la note voisine s’efface');
        S.set(s, i, s.sol[i]); assert.equal(s.v[i], -1, 'le même chiffre une 2e fois efface');
        S.set(s, i, wrongV); assert.deepEqual(S.wrong(s), [i]);
        const dup = S.create(4, 'facile', L.rng('d')), a = dup.given.indexOf(0), peer = S.peers(dup, a).find(x => dup.v[x] >= 0); S.set(dup, a, dup.v[peer]); assert.ok(S.conflicts(dup).includes(a));
        const h = S.hint(s); assert.equal(h.i, i); assert.equal(h.wrong, true);
        let k = 0; while (!S.won(s) && k++ < 30) { const x = S.hint(s); S.set(s, x.i, -1); S.set(s, x.i, x.v); }
        assert.ok(S.won(s));
    });

    console.log('⚪ Solitaire à billes (moteur)');
    const B = C.bille;
    await t('plateaux de 33 et 37 trous ; sauter, refus, ↶ ; une suite gagnante (une bille au centre) trouvée et rejouée', () => {
        const s = B.create('anglais'); assert.equal(B.left(s), 32); assert.equal(s.b[24], 0); assert.equal(B.left(B.create('europeen')), 36);
        assert.equal(B.moves(s).length, 4);
        assert.equal(B.jump(s, 0, 2), null, 'hors plateau'); assert.deepEqual(B.jump(s, 22, 24), [22, 23, 24]);
        assert.deepEqual(s.moves, [[22, 23, 24]]); assert.equal(s.b[23], 0); assert.equal(B.left(s), 31);
        B.undo(s); assert.equal(B.left(s), 32); assert.equal(s.b[24], 0);
        const t0 = Date.now(), path = B.solve(B.create('anglais'), {limit: 2e6, target: 24}); assert.ok(path && path.length === 31); assert.ok(Date.now() - t0 < 5000);
        const p = B.create('anglais'); path.forEach(([a, , c]) => assert.ok(B.jump(p, a, c)));
        assert.deepEqual(B.status(p), {left: 1, over: true, won: true, perfect: true});
        const stuck = B.create('anglais'); stuck.b = stuck.b.map(v => (v < 0 ? -1 : 0)); stuck.b[0 + 2] = 1; stuck.b[46] = 1;
        assert.deepEqual(B.status(stuck), {left: 2, over: true, won: false, perfect: false});
        assert.equal(B.solve(stuck), null, 'plus de solution');
    });

    console.log('🗼 Tours de Hanoï (moteur)');
    const H = C.hanoi;
    await t('règles, minimum 2ⁿ − 1 en suivant le conseil, et le conseil retrouve le chemin le plus court depuis n’importe où', () => {
        const s = H.create(3); assert.deepEqual(s.pegs, [[3, 2, 1], [], []]);
        assert.ok(H.move(s, 0, 2)); assert.equal(H.move(s, 0, 2), false, 'pas sur un plus petit'); assert.equal(H.move(s, 1, 0), false, 'piquet vide');
        H.undo(s); assert.deepEqual(s.pegs, [[3, 2, 1], [], []]);
        for (let n = 3; n <= 8; n++) { const h = H.create(n); assert.equal(H.left(h), H.min(n)); let k = 0; while (!H.won(h)) { const m = H.next(h); assert.ok(H.move(h, m[0], m[1])); k++; } assert.equal(k, 2 ** n - 1); }
        assert.equal(H.create(99).n, 8); assert.equal(H.create(1).n, 3);
        const R = L.rng('hn');
        for (let k = 0; k < 20; k++) {
            const h = H.create(6); for (let j = 0; j < 30; j++) { const a = Math.floor(R() * 3), b = Math.floor(R() * 3); H.move(h, a, b); }
            const left = H.left(h); let c = 0; while (!H.won(h)) { const m = H.next(h); H.move(h, m[0], m[1]); c++; } assert.equal(c, left, 'le conseil suit le plus court chemin');
        }
    });

    console.log('💡 Interrupteurs (moteur)');
    const I = C.inter;
    await t('une lampe change elle et ses 4 voisines ; toutes les grilles de 3 à 7 sont solubles, la solution éteint tout, au plus court', () => {
        const s = {n: 3, on: Array(9).fill(0), presses: 0, min: 0}; I.press(s, 4); assert.deepEqual(s.on, [0, 1, 0, 1, 1, 1, 0, 1, 0]); I.press(s, 0); assert.deepEqual(s.on, [1, 0, 0, 0, 1, 1, 0, 1, 0]);
        for (let n = 3; n <= 7; n++) for (const lvl of I.LEVELS) {
            const g = I.create(n, lvl, L.rng(`${n}${lvl}`)); assert.equal(g.n, n); assert.ok(g.on.some(Boolean), 'pas déjà éteinte');
            const sol = I.solve(g); assert.ok(sol, `${n} ${lvl} soluble`); assert.equal(sol.length, g.min);
            const u = {...g, on: g.on.slice()}; sol.forEach(i => I.press(u, i)); assert.ok(I.won(u));
        }
        // 5 × 5 : il existe des grilles sans solution (on ne les tire jamais) ; la plus courte est trouvée parmi les 4 possibles
        const bad = {n: 5, on: Array(25).fill(0)}; bad.on[0] = 1; assert.equal(I.solve(bad), null);
        const one = {n: 5, on: Array(25).fill(0)}; I.press(one, 12); assert.deepEqual(I.solve(one), [12]);
    });

    await t('chaque texte des fichiers des jeux, chaque nom de dessin a sa traduction dans les 7 langues', () => {
        const X = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const FILES = ['app-jeu-casse-tete.js', 'app-jeu-casse-tete2.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
        const extra = [...new Set(G.PICS.map(p => p.name)), 'Motif', '▦ Logimages', '🧮 Sudoku', '⚪ Solitaire à billes', '🗼 Tours de Hanoï', '💡 Interrupteurs'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rk = /\b(desc|label|title|short|eyebrow|rulesHint|namePh|name|hint|fieldsTitle):\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rk.exec(src))) { const s = un(m[2]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rl = /\[\s*'\w+',\s*'((?:[^'\\]|\\.)*)'\]/g;
                while ((m = rl.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-casse-tete-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
for ($i = 0; $i < 40; $i++) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Ancêtre' . $i, 'MAZAUD', $i % 2 ? 'female' : 'male', 'deceased']);
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Vivant','Toujours','male','living')");
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES('Cachée','Secrète','female','deceased',1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['logimages', 'sudoku', 'billes', 'hanoi', 'interrupteurs'];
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
        await page.evaluate(m => localStorage.setItem('genealogie-sosa-map', JSON.stringify(m)), SOSA);
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const setup = async key => {
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
        };
        const startGame = async key => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jp-bar'); const g = await game(); assert.equal(g.kind, key); return g; };
        const rules = async re => { await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), re); await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };
        const fresh = async key => { await J(() => { const J = window.LCNDA_JEUX_FAMILLE; if (J.gameCount() >= 8) localStorage.setItem('lcnda-jeux-famille-v1', JSON.stringify(J._games().slice(0, 2))); }); await page.click('[data-jf-new]').catch(() => {}); await setup(key); };

        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'demineur', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('▦ logimages : colorier (glisser), croix au clic droit, ✓ vérifier, 💡, ↶, gagné avec record, partie reprise', async () => {
            await setup('logimages'); await page.click('[data-jf-seg="size"][data-v="5"]'); const g0 = await startGame('logimages'); watch = true;
            assert.equal(await page.$$eval('.jlg-board .jlg-c', l => l.length), 25); assert.equal(await page.$$eval('.jlg-board .jlg-clue', l => l.length), 10);
            const px = g0.s.px, wrong = px.findIndex(v => !v);
            // un geste sur deux cases de la première ligne
            const a = await page.$('.jlg-board [data-i="0"]'), b = await page.$('.jlg-board [data-i="1"]'), ba = await a.boundingBox(), bb = await b.boundingBox();
            await page.mouse.move(ba.x + 5, ba.y + 5); await page.mouse.down(); await page.mouse.move(bb.x + 5, bb.y + 5, {steps: 3}); await page.mouse.up();
            let g = await game(); assert.deepEqual(g.s.cells.slice(0, 2), [1, 1], 'deux cases d’un seul geste'); assert.equal(g.hist.length, 1, 'un seul ↶ pour le geste');
            await page.click('[data-jp-undo]'); g = await game(); assert.deepEqual(g.s.cells.slice(0, 2), [0, 0]);
            await page.click(`.jlg-board [data-i="${wrong}"]`); await page.click('[data-jlg-check]'); assert.match(await page.textContent('[data-jlg-msg]'), /Cases fausses : 1/);
            await page.click(`.jlg-board [data-i="${wrong}"]`); await page.click(`.jlg-board [data-i="${wrong}"]`, {button: 'right'}); assert.equal((await game()).s.cells[wrong], 2, 'clic droit : croix');
            const good = c => c.filter((v, i) => (v === 1 && px[i]) || (v === 2 && !px[i])).length, before = good((await game()).s.cells);
            await page.click('[data-jp-hint]'); g = await game(); assert.equal(g.hintsLeft, 2); assert.equal(good(g.s.cells), before + 1, 'le conseil pose une case juste'); await page.waitForSelector('.jlg-c.is-hint');
            await rules(/coloriées à la suite/);
            // reprise depuis la colonne de gauche
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jlg-board');
            assert.deepEqual((await game()).s.cells, g.s.cells);
            // une partie neuve, gagnée sans ↶, au clavier (flèches + Entrée)
            await fresh('logimages'); await page.click('[data-jf-seg="size"][data-v="5"]'); const g1 = await startGame('logimages');
            await page.focus('.jlg-board [data-i="0"]');
            for (let i = 0; i < 25; i++) { if (g1.s.px[i]) await page.keyboard.press('Enter'); if (i % 5 < 4) await page.keyboard.press('ArrowRight'); else if (i < 24) { for (let k = 0; k < 4; k++) await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); } }
            await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            assert.match(await page.textContent('.goose-status'), /L’image était/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').logimages?.['5']); assert.equal(rec.w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'logimages.png'), fullPage: true});
            watch = false;
        });
        await t('🧮 sudoku : chiffre au pavé et au clavier, notes, erreur surlignée, 💡, ↶, grille finie', async () => {
            await fresh('sudoku'); await page.click('[data-jf-seg="size"][data-v="4"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g0 = await startGame('sudoku'); watch = true;
            assert.equal(await page.$$eval('.jsd-board .jsd-c', l => l.length), 16); assert.equal(await page.$$eval('.jsd-pad [data-jsd-d]', l => l.length), 5);
            const empty = g0.s.given.map((v, i) => (v ? -1 : i)).filter(i => i >= 0), i0 = empty[0], bad = (g0.s.sol[i0] + 1) % 4;
            await page.click(`.jsd-board [data-i="${i0}"]`); await page.click(`[data-jsd-d="${bad}"]`);
            assert.equal((await game()).s.v[i0], bad); await page.waitForSelector(`.jsd-board [data-i="${i0}"].is-bad`);
            await page.click('[data-jsd-notes]'); await page.click(`.jsd-board [data-i="${empty[1]}"]`); await page.keyboard.press('1'); await page.keyboard.press('2');
            assert.equal((await game()).s.notes[empty[1]], 3, 'deux notes'); await page.waitForSelector('.jsd-notes');
            await page.keyboard.press('n');
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[i0], g0.s.sol[i0], 'le conseil corrige l’erreur');
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[i0], bad); assert.equal(g.undos, 1);
            await rules(/une seule fois/);
            for (const i of empty) { await page.click(`.jsd-board [data-i="${i}"]`); await page.keyboard.press(String(g0.s.sol[i] + 1)); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Grille remplie/);
            if (shots) await page.screenshot({path: path.join(shots, 'sudoku.png'), fullPage: true});
            await fresh('sudoku'); await page.click('[data-jf-seg="size"][data-v="9"]'); const g9 = await startGame('sudoku'); assert.equal(g9.s.n, 9); assert.equal(await page.$$eval('.jsd-board .jsd-c', l => l.length), 81);
            watch = false;
        });
        await t('⚪ solitaire : toucher une bille puis un trou, glisser, ↶, 💡, une bille au centre (parfait), plateau européen', async () => {
            await fresh('billes'); await startGame('billes'); watch = true;
            assert.equal(await page.$$eval('.jsb-board .jsb-h', l => l.length), 33); assert.equal(await page.$$eval('.jsb-board .has-b', l => l.length), 32);
            await page.click('.jsb-board [data-i="10"]'); assert.equal(await page.$$eval('.jsb-board .is-to', l => l.length), 1);
            await page.click('.jsb-board [data-i="24"]'); let g = await game(); assert.deepEqual(g.s.moves, [[10, 17, 24]]);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.moves.length, 0);
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jsb-board .is-hint'); assert.equal((await game()).hintsLeft, 2);
            await rules(/saute par-dessus/);
            // la suite gagnante, à la souris (glisser pour le premier saut)
            const path0 = await J(() => window.LCNDA_CASSE_TETE.bille.solve(window.LCNDA_CASSE_TETE.bille.create('anglais'), {limit: 2e6, target: 24}));
            const [f0, , t0] = path0[0], bf = await (await page.$(`.jsb-board [data-i="${f0}"]`)).boundingBox(), bt = await (await page.$(`.jsb-board [data-i="${t0}"]`)).boundingBox();
            await page.mouse.move(bf.x + bf.width / 2, bf.y + bf.height / 2); await page.mouse.down(); await page.mouse.move(bt.x + bt.width / 2, bt.y + bt.height / 2, {steps: 6}); await page.mouse.up();
            assert.equal((await game()).s.moves.length, 1, 'glisser une bille');
            for (const [a, , c] of path0.slice(1)) { await page.click(`.jsb-board [data-i="${a}"]`); await page.click(`.jsb-board [data-i="${c}"]`); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /parfait/);
            if (shots) await page.screenshot({path: path.join(shots, 'billes.png'), fullPage: true});
            await fresh('billes'); await page.click('[data-jf-seg="board"][data-v="europeen"]'); await startGame('billes');
            assert.equal(await page.$$eval('.jsb-board .jsb-h', l => l.length), 37);
            watch = false;
        });
        await t('🗼 Hanoï : prénoms de la lignée paternelle sur les disques (jamais le vivant), coups, refus, ↶, 💡, gagné au minimum', async () => {
            await fresh('hanoi'); await page.click('[data-jf-seg="disks"][data-v="7"]'); const g7 = await startGame('hanoi');
            assert.equal(g7.names[1].first, 'Ancêtre0'); assert.equal(g7.names[2].first, 'Ancêtre1'); assert.equal(g7.names[3].first, 'Ancêtre3', 'Sosa 4');
            assert.equal(g7.names[7], undefined, 'Sosa 64 est vivant : le disque reste sans prénom'); assert.ok(!JSON.stringify(g7).match(/Vivant|Cachée/));
            assert.match(await page.textContent('.jhn-board'), /Ancêtre0/); assert.ok(!(await page.textContent('.goose-page')).includes('Vivant'));
            await fresh('hanoi'); await page.click('[data-jf-seg="disks"][data-v="3"]'); await startGame('hanoi'); watch = true;
            await page.click('[data-peg="0"]'); await page.click('[data-peg="2"]'); let g = await game(); assert.deepEqual(g.s.pegs, [[3, 2], [], [1]]);
            await page.click('[data-peg="0"]'); await page.click('[data-peg="2"]'); assert.match(await page.textContent('.jp-panel'), /plus petit/); assert.equal((await game()).s.moves.length, 1);
            await page.click('[data-jp-undo]'); assert.equal((await game()).s.moves.length, 0);
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jhn-peg.is-from');
            await rules(/disque plus petit/);
            await fresh('hanoi'); await page.click('[data-jf-seg="disks"][data-v="3"]'); await startGame('hanoi');
            for (const [a, b] of [[0, 2], [0, 1], [2, 1], [0, 2], [1, 0], [1, 2], [0, 2]]) { await page.keyboard.press(String(a + 1)); await page.keyboard.press(String(b + 1)); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /le minimum/);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').hanoi?.['3']); assert.equal(rec.best.v, 7);
            if (shots) await page.screenshot({path: path.join(shots, 'hanoi.png'), fullPage: true});
            watch = false;
        });
        await t('💡 interrupteurs : toucher une lampe change ses voisines, ↶, 💡, tout éteindre en suivant la solution', async () => {
            await fresh('interrupteurs'); await page.click('[data-jf-seg="size"][data-v="3"]'); const g0 = await startGame('interrupteurs'); watch = true;
            assert.equal(await page.$$eval('.jin-board .jin-c', l => l.length), 9);
            await page.click('.jin-board [data-i="4"]'); let g = await game(); assert.deepEqual(g.s.on.map((v, i) => v ^ g0.s.on[i]), [0, 1, 0, 1, 1, 1, 0, 1, 0]); assert.equal(g.s.presses, 1);
            await page.click('[data-jp-undo]'); g = await game(); assert.deepEqual(g.s.on, g0.s.on); assert.equal(g.s.presses, 0);
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jin-c.is-hint');
            await rules(/tout éteindre/);
            await fresh('interrupteurs'); await page.click('[data-jf-seg="size"][data-v="5"]'); const g1 = await startGame('interrupteurs');
            const sol = await J(s => window.LCNDA_CASSE_TETE.inter.solve(s), g1.s); assert.equal(sol.length, g1.s.min);
            for (const i of sol) await page.click(`.jin-board [data-i="${i}"]`);
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Tout est éteint/);
            if (shots) await page.screenshot({path: path.join(shots, 'interrupteurs.png'), fullPage: true});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await fresh('interrupteurs'); await startGame('interrupteurs'); await page.click('.jin-board [data-i="0"]');
            await fresh('hanoi'); await startGame('hanoi'); await page.click('[data-peg="0"]'); await page.click('[data-peg="1"]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await page.evaluate(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    await fresh(k); await page.waitForTimeout(100);
                    if (theme && k === 'logimages') await page.click('[data-jf-seg="size"][data-v="15"]');
                    if (theme && k === 'sudoku') await page.click('[data-jf-seg="size"][data-v="9"]');
                    if (theme && k === 'billes') await page.click('[data-jf-seg="board"][data-v="europeen"]');
                    if (theme && k === 'hanoi') await page.click('[data-jf-seg="disks"][data-v="8"]');
                    if (theme && k === 'interrupteurs') await page.click('[data-jf-seg="size"][data-v="7"]');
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

        await t('en anglais : préparations, parties et règles traduites', async () => {
            const RR = require('../scripts/i18n-remaining.js'), isFr = RR.make('en');
            const c2 = await browser.newContext({viewport: {width: 1300, height: 900}});
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
            await c2.addInitScript(() => { try { if (!sessionStorage.getItem('t-en')) { localStorage.setItem('lcnda-langue', 'en'); sessionStorage.setItem('t-en', '1'); } localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
            const p = await c2.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
            await p.goto(base); await p.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
            await p.evaluate(async () => { await window.LCNDA_APP.setModule('jeu'); }); await p.waitForSelector('select[name="variant"]');
            const opts = await p.$$eval('select[name="variant"] option', l => l.map(o => o.textContent));
            assert.ok(opts.includes('▦ Picture logic') && opts.includes('🗼 Tower of Hanoi') && opts.includes('💡 Light switches'), opts.join(' | '));
            const texts = () => p.evaluate(() => {
                const el = document.querySelector('.goose-page'), out = new Set(), skip = 'script, style, textarea, svg text, .jf-player input, .side-button strong, .ui-avatar, [data-jf-sub], .jhn-d, .jhn-names';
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
