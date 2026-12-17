'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 3 casse-tête solo de la 4e série (b) : ⛺ Tentes et arbres, ➗ Calcul en cages, ⭐ Étoiles cachées.
 *     node tests/test-jeux-casse-tete4b.js          (SHOTS=dossier pour garder des captures, NOBROWSER=1 pour la partie Node seule)
 * 1. Les moteurs sans écran (require) : chaque grille générée (toutes les tailles, tous les niveaux) est juste et n'a qu'UNE solution,
 *    comptée par un solveur indépendant écrit ici (pas celui du jeu) quand la taille le permet ; ✓ (cases fausses), 💡 jusqu'à la fin.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 3 jeux dans « Jeu ▾ », une partie de chacun gagnée à la
 *    souris ou au clavier (✓, 💡, ↶, règles, record), partie gardée et reprise, aucun POST, kiosque, 390 px clair et sombre sans débordement,
 *    anglais, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

global.window = global; global.document = global.document || {getElementById: () => null, querySelector: () => null, addEventListener: () => {}};
const L = require('../assets/js/app-jeu-famille-logique.js');
const C = require('../assets/js/app-jeu-casse-tete4b-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const LV = ['facile', 'moyen', 'difficile'];
const nb = (n, i, diag) => { const r = Math.floor(i / n), c = i % n, out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; if (!diag && dr && dc) continue; const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); } return out; };
const popc = m => { let k = 0; while (m) { k += m & 1; m >>= 1; } return k; };

(async () => {
    console.log('⛺ Tentes et arbres (moteur)');
    const T = C.tentes;
    /** les tentes et les arbres se mettent-ils par paires voisines ? (couplage, écrit ici) */
    const pairs = (n, trees, tents) => {
        const tl = tents.map((x, i) => (x ? i : -1)).filter(i => i >= 0), owner = {};
        if (tl.length !== trees.filter(Boolean).length) return false;
        const aug = (i, seen) => nb(n, i, false).some(j => { if (!trees[j] || seen[j]) return false; seen[j] = 1; if (owner[j] == null || aug(owner[j], seen)) { owner[j] = i; return true; } return false; });
        return tl.every(i => aug(i, {}));
    };
    /** compter les solutions (jusqu'à 2) ligne par ligne : toutes les façons de poser rows[r] tentes, sans s'occuper des arbres avant la fin */
    const ttCount = s => {
        const {n} = s, col = Array(n).fill(0), tents = Array(n * n).fill(0); let found = 0;
        const go = (r, prev) => {
            if (found > 1) return;
            if (r === n) { if (col.every((x, c) => x === s.cols[c]) && pairs(n, s.trees, tents)) found++; return; }
            for (let m = 0; m < 1 << n; m++) {
                if (popc(m) !== s.rows[r] || (m & (m << 1)) || (m & (prev | prev << 1 | prev >> 1))) continue;
                let bad = false; for (let c = 0; c < n && !bad; c++) if (m & (1 << c) && (s.trees[r * n + c] || col[c] >= s.cols[c] || !nb(n, r * n + c, false).some(j => s.trees[j]))) bad = true;
                if (s.given.some((g, i) => g && Math.floor(i / n) === r && !(m & (1 << (i % n))))) bad = true;
                if (bad) continue;
                for (let c = 0; c < n; c++) if (m & (1 << c)) { col[c]++; tents[r * n + c] = 1; }
                go(r + 1, m);
                for (let c = 0; c < n; c++) if (m & (1 << c)) { col[c]--; tents[r * n + c] = 0; }
            }
        };
        go(0, 0); return found;
    };
    await t('6 à 12, tous les niveaux : une tente par arbre, jamais deux tentes voisines, nombres justes, une seule solution, moins de tentes données aux niveaux durs', () => {
        for (const n of T.SIZES) {
            const giv = {};
            for (const lv of LV) for (let k = 0; k < 2; k++) {
                const t0 = Date.now(), s = T.create(n, lv, L.rng(`tt${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 4000, `${n} ${lv} rapide`);
                assert.equal(s.sol.filter(Boolean).length, s.trees.filter(Boolean).length, 'autant de tentes que d’arbres');
                s.sol.forEach((x, i) => { if (x) { assert.ok(!s.trees[i]); assert.ok(!nb(n, i, true).some(j => s.sol[j]), 'tentes jamais voisines'); } });
                assert.ok(pairs(n, s.trees, s.sol), 'une tente par arbre');
                for (let r = 0; r < n; r++) assert.equal(s.sol.slice(r * n, r * n + n).filter(Boolean).length, s.rows[r]);
                for (let c = 0; c < n; c++) assert.equal(s.sol.filter((x, i) => x && i % n === c).length, s.cols[c]);
                s.given.forEach((g, i) => { if (g) { assert.equal(s.sol[i], 1); assert.equal(s.v[i], 1); } });
                if (n <= 8) assert.equal(ttCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
                const sols = T.solve(s, {limit: 2}); assert.ok(!sols.cut); assert.ok(sols.length === 1 || lv !== 'difficile');
                assert.deepEqual(T.solve(s, {limit: 2, fixed: s.given}), [s.sol]);
                if (!k) giv[lv] = s.given.filter(Boolean).length;
            }
            assert.ok(giv.facile >= giv.moyen && giv.moyen >= giv.difficile && giv.difficile === 0, `${n} : ${JSON.stringify(giv)}`);
        }
        assert.deepEqual(T.create(8, 'moyen', L.rng('a')).sol, T.create(8, 'moyen', L.rng('a')).sol, 'même graine, même grille');
    });
    await t('toucher (vide → tente → herbe → vide), règles enfreintes en rouge, herbe sûre, cases fausses, conseil jusqu’à la fin', () => {
        const s = T.create(8, 'difficile', L.rng('j')), n = 8, i = s.sol.findIndex(Boolean);
        T.cycle(s, i); assert.equal(s.v[i], 1); T.cycle(s, i); assert.equal(s.v[i], 2); T.cycle(s, i); assert.equal(s.v[i], 0); T.cycle(s, i, true); assert.equal(s.v[i], 2);
        assert.equal(T.cycle(s, s.trees.indexOf(1)), false, 'un arbre ne change pas');
        assert.deepEqual(T.wrong(s), [i], 'de l’herbe sur une tente');
        s.v[i] = 1; const j = nb(n, i, true).find(x => !s.trees[x]); s.v[j] = 1; assert.ok(T.conflicts(s).includes(i) && T.conflicts(s).includes(j), 'deux tentes voisines');
        s.v[j] = 0; const k = T.grass(s); assert.ok(k > 0); nb(n, i, true).forEach(x => { if (!s.trees[x]) assert.equal(s.v[x], 2, 'herbe autour de la tente'); }); assert.deepEqual(T.wrong(s), [], 'l’herbe sûre n’est jamais fausse');
        let h = 0; while (!T.won(s) && h++ < 80) { const x = T.hint(s); s.v[x.i] = x.v; }
        assert.ok(T.won(s)); assert.deepEqual(T.conflicts(s), []);
        const lone = {n: 3, trees: [0, 0, 0, 0, 0, 0, 0, 0, 1], rows: [1, 0, 0], cols: [1, 0, 0], v: [1, 0, 0, 0, 0, 0, 0, 0, 0]}; assert.deepEqual(T.conflicts(lone), [0], 'une tente sans arbre voisin');
    });

    console.log('➗ Calcul en cages (moteur)');
    const G = C.cages;
    /** le résultat d'une cage (écrit ici) : une opération qui marche ? */
    const okCage = (cg, vals, noOps) => {
        const sum = vals.reduce((a, b) => a + b, 0), prod = vals.reduce((a, b) => a * b, 1), hi = Math.max(...vals), lo = Math.min(...vals);
        const res = {'=': vals[0], '+': sum, '*': prod, '-': vals.length === 2 ? hi - lo : NaN, '/': vals.length === 2 && hi % lo === 0 ? hi / lo : NaN};
        const ops = noOps ? (vals.length === 1 ? ['='] : vals.length === 2 ? ['+', '-', '*', '/'] : ['+', '*']) : [cg.op];
        return ops.some(o => res[o] === cg.t);
    };
    /** compter les solutions (jusqu'à 2) : case par case, chiffres distincts en ligne et en colonne, cages pleines justes */
    const cgCount = s => {
        const {n} = s, v = Array(n * n).fill(0), lastOf = s.cages.map(cg => Math.max(...cg.cells)); let found = 0;
        const closes = Array.from({length: n * n}, () => []); lastOf.forEach((i, k) => closes[i].push(k));
        const go = i => {
            if (found > 1) return; if (i === n * n) { found++; return; }
            const r = Math.floor(i / n), c = i % n;
            for (let d = 1; d <= n; d++) {
                let bad = false; for (let k = 0; k < n && !bad; k++) if ((k < c && v[r * n + k] === d) || (k < r && v[k * n + c] === d)) bad = true;
                if (bad) continue; v[i] = d;
                if (closes[i].every(k => okCage(s.cages[k], s.cages[k].cells.map(j => v[j]), s.noOps))) go(i + 1);
            }
            v[i] = 0;
        };
        go(0); return found;
    };
    await t('4 × 4 à 7 × 7, tous les niveaux, avec et sans opération : grille latine, cages reliées et justes, une seule solution', () => {
        for (const n of G.SIZES) {
            const big = {};
            for (const lv of LV) for (const noOps of [false, true]) {
                const t0 = Date.now(), s = G.create(n, lv, noOps, L.rng(`cg${n}${lv}${noOps}`)); assert.ok(Date.now() - t0 < 8000, `${n} ${lv} ${noOps} : ${Date.now() - t0} ms`);
                for (let i = 0; i < n * n; i++) assert.ok(G.peers(s, i).every(j => s.sol[j] !== s.sol[i]), 'latine');
                assert.equal(s.noOps, noOps);
                const seen = new Set();
                s.cages.forEach((cg, k) => {
                    assert.ok(cg.cells.length >= 1 && cg.cells.length <= 4, 'cage de 1 à 4 cases');
                    cg.cells.forEach(i => { assert.equal(s.cage[i], k); assert.ok(!seen.has(i)); seen.add(i); });
                    const set = new Set([cg.cells[0]]), todo = [cg.cells[0]]; while (todo.length) { const a = todo.pop(); nb(n, a, false).forEach(b => { if (cg.cells.includes(b) && !set.has(b)) { set.add(b); todo.push(b); } }); }
                    assert.equal(set.size, cg.cells.length, 'cage d’un seul tenant');
                    assert.ok(okCage(cg, cg.cells.map(i => s.sol[i]), false), 'résultat juste');
                    if (cg.op === '-' || cg.op === '/') assert.equal(cg.cells.length, 2);
                });
                assert.equal(seen.size, n * n);
                if (n <= 5) assert.equal(cgCount(s), 1, `${n} ${lv} ${noOps} : une seule solution (compteur du test)`);
                const sols = G.solve(s, {limit: 2}); assert.equal(sols.length, 1); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
                if (!noOps) big[lv] = s.cages.reduce((a, cg) => a + cg.cells.length, 0) / s.cages.length;
            }
            assert.ok(big.facile <= big.moyen && big.moyen <= big.difficile + 0.4, `${n} : des cages plus grandes aux niveaux durs ${JSON.stringify(big)}`);
        }
        assert.equal(G.label({t: 12, op: '+', cells: [0, 1, 2]}, false), '12+'); assert.equal(G.label({t: 2, op: '/', cells: [0, 1]}, false), '2÷'); assert.equal(G.label({t: 2, op: '/', cells: [0, 1]}, true), '2');
    });
    await t('poser, doublon, cage fausse, notes, conseil jusqu’à la fin', () => {
        const s = G.create(5, 'moyen', false, L.rng('j')), cg = s.cages.find(x => x.cells.length >= 2), [a, b] = cg.cells;
        G.set(s, a, s.sol[a]); G.set(s, a, s.sol[a]); assert.equal(s.v[a], 0, 'le même chiffre efface');
        const peer = G.peers(s, a).find(j => !s.given[j]); G.set(s, a, 3); G.set(s, peer, 3); assert.ok(G.conflicts(s).includes(a) && G.conflicts(s).includes(peer), 'doublon');
        s.v.fill(0); cg.cells.forEach(i => { s.v[i] = s.sol[i]; }); assert.ok(!G.conflicts(s).includes(a));
        s.v[b] = s.sol[b] === 1 ? 2 : 1; if (!okCage(cg, cg.cells.map(i => s.v[i]), false)) assert.ok(G.conflicts(s).includes(a) && G.conflicts(s).includes(b), 'cage pleine au résultat faux');
        assert.deepEqual(G.wrong(s), [b]);
        s.v.fill(0); const j = G.peers(s, a)[0]; G.note(s, j, 2); G.set(s, a, 2); assert.equal(s.notes[j] & 4, 0, 'la note voisine s’efface'); s.v[a] = 0;
        let k = 0; while (!G.won(s) && k++ < 60) { const h = G.hint(s); s.v[h.i] = 0; G.set(s, h.i, h.v); }
        assert.ok(G.won(s)); assert.deepEqual(G.conflicts(s), []);
        const sx = G.create(4, 'moyen', true, L.rng('x')); sx.v = sx.sol.slice(); assert.deepEqual(G.conflicts(sx), [], 'sans opération : la solution est juste');
    });

    console.log('⭐ Étoiles cachées (moteur)');
    const S = C.etoiles;
    /** compter les solutions (jusqu'à 2), case par case */
    const etCount = s => {
        const {n, k, zone} = s, v = Array(n * n).fill(0), row = Array(n).fill(0), col = Array(n).fill(0), zc = Array(n).fill(0); let found = 0;
        const go = i => {
            if (found > 1) return;
            if (i === n * n) { if (col.every(x => x === k) && zc.every(x => x === k)) found++; return; }
            const r = Math.floor(i / n), c = i % n;
            if (c === 0 && r > 0 && row[r - 1] !== k) return;
            // une étoile ici ?
            if (row[r] < k && col[c] < k && zc[zone[i]] < k && !nb(n, i, true).some(j => j < i && v[j])) { v[i] = 1; row[r]++; col[c]++; zc[zone[i]]++; go(i + 1); v[i] = 0; row[r]--; col[c]--; zc[zone[i]]--; }
            if (row[r] + (n - 1 - c) >= k) go(i + 1);
        };
        go(0); return found;
    };
    await t('1 étoile (5 à 8) et 2 étoiles (8 à 10), tous les niveaux : zones d’un seul tenant, solution juste, une seule solution', () => {
        for (const k of [1, 2]) for (const n of S.SIZES[k]) for (const lv of LV) {
            const t0 = Date.now(), s = S.create(n, k, lv, L.rng(`et${n}${k}${lv}`)); assert.ok(Date.now() - t0 < 4000, `${n} ${k} ${lv} rapide`);
            assert.equal(new Set(s.zone).size, n, 'n zones');
            for (let z = 0; z < n; z++) {
                const cells = s.zone.map((x, i) => (x === z ? i : -1)).filter(i => i >= 0), set = new Set([cells[0]]), todo = [cells[0]];
                while (todo.length) { const a = todo.pop(); nb(n, a, false).forEach(b => { if (s.zone[b] === z && !set.has(b)) { set.add(b); todo.push(b); } }); }
                assert.equal(set.size, cells.length, 'zone d’un seul tenant'); assert.equal(cells.filter(i => s.sol[i]).length, k, 'k étoiles par zone');
            }
            for (let a = 0; a < n; a++) { assert.equal(s.sol.slice(a * n, a * n + n).filter(Boolean).length, k); assert.equal(s.sol.filter((x, i) => x && i % n === a).length, k); }
            s.sol.forEach((x, i) => { if (x) assert.ok(!nb(n, i, true).some(j => s.sol[j]), 'jamais voisines'); });
            s.v.forEach((x, i) => { if (x) { assert.equal(x, 2); assert.equal(s.sol[i], 0); } });
            if (n <= 8) assert.equal(etCount(s), 1, `${n} ${k} ${lv} : une seule solution (compteur du test)`);
            const sols = S.solve(s); assert.equal(sols.length, 1); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
        }
    });
    await t('toucher (vide → étoile → point → vide), règles enfreintes en rouge, points autour, cases fausses, conseil jusqu’à la fin', () => {
        const s = S.create(6, 1, 'difficile', L.rng('j')), n = 6, i = s.sol.findIndex(Boolean);
        S.cycle(s, i); assert.equal(s.v[i], 1); S.cycle(s, i); assert.equal(s.v[i], 2); S.cycle(s, i); assert.equal(s.v[i], 0); S.cycle(s, i, true); assert.equal(s.v[i], 2);
        assert.deepEqual(S.wrong(s), [i]); s.v[i] = 1;
        const j = nb(n, i, true)[0]; s.v[j] = 1; assert.ok(S.conflicts(s).includes(i) && S.conflicts(s).includes(j), 'deux étoiles voisines'); s.v[j] = 0;
        assert.ok(S.dots(s) > 0); nb(n, i, true).forEach(x => assert.equal(s.v[x], 2)); assert.deepEqual(S.wrong(s), []);
        let k = 0; while (!S.won(s) && k++ < 40) { const h = S.hint(s); s.v[h.i] = h.v; }
        assert.ok(S.won(s)); assert.deepEqual(S.conflicts(s), []);
    });

    await t('chaque texte des fichiers des jeux a sa traduction dans les 7 langues', () => {
        const X = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const FILES = ['app-jeu-casse-tete4b.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
        const extra = ['⛺ Tentes et arbres', '➗ Calcul en cages', '⭐ Étoiles cachées', 'addition', 'soustraction', 'multiplication', 'division', 'chiffre donné',
            '2 étoiles par ligne, colonne et zone', '1 étoile par ligne, colonne et zone'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = X.loadDict(l), miss = [];
            for (const f of FILES) {
                const src = fs.readFileSync(f, 'utf8'); let m;
                const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
                const rk = /\b(desc|label|title|short|eyebrow|rulesHint|namePh|name|hint|fieldsTitle):\s*'((?:[^'\\]|\\.)*)'/g;
                while ((m = rk.exec(src))) { const s = un(m[2]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(`${path.basename(f)} ${s}`); }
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-casse-tete4b-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
for ($i = 0; $i < 10; $i++) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Ancêtre' . $i, 'MAZAUD', $i % 2 ? 'female' : 'male', 'deceased']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['tentes', 'cages', 'etoiles'];
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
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
        const J = (fn, arg) => page.evaluate(fn, arg);
        const game = () => J(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
        const setup = async key => {
            if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); }
            await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`);
        };
        const startGame = async key => { await page.click('#jf-setup-form [type=submit]'); await page.waitForSelector('[data-jf-play] .jp-bar', {timeout: 20000}); const g = await game(); assert.equal(g.kind, key); return g; };
        const rules = async re => { await page.click('[data-jp-rules]'); await page.waitForSelector('dialog[open] .jp-rules'); assert.match(await page.textContent('dialog[open]'), re); await page.click('dialog[open] [data-h-close]'); await page.waitForFunction(() => !document.querySelector('dialog[open]')); };
        const fresh = async key => { await J(() => { const J = window.LCNDA_JEUX_FAMILLE; if (J.gameCount() >= 8) localStorage.setItem('lcnda-jeux-famille-v1', JSON.stringify(J._games().slice(0, 2))); }); await page.click('[data-jf-new]').catch(() => {}); await setup(key); };
        const rec = (k, key) => J(([a, b]) => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}')[a]?.[b], [k, key]);

        await t('les 3 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'sudoku', 'kakuro', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('⛺ tentes : toucher (tente, herbe, vide), clic droit, clavier, nombres, herbe sûre, ✓, 💡, ↶, partie reprise, grille finie avec record', async () => {
            await setup('tentes'); await page.click('[data-jf-seg="size"][data-v="6"]'); await page.click('[data-jf-seg="level"][data-v="difficile"]'); const g0 = await startGame('tentes'); watch = true;
            assert.equal(await page.$$eval('.jtt-board .jtt-c.is-tree', l => l.length), g0.s.trees.filter(Boolean).length);
            assert.equal(await page.$$eval('.jtt-board .jtt-k:not(.jtt-corner)', l => l.length), 12, 'les nombres des lignes et colonnes');
            const t1 = g0.s.sol.findIndex(Boolean);
            await page.click(`.jtt-board [data-i="${t1}"]`); assert.equal((await game()).s.v[t1], 1);
            await page.click(`.jtt-board [data-i="${t1}"]`); assert.equal((await game()).s.v[t1], 2);
            await page.click(`.jtt-board [data-i="${t1}"]`, {button: 'right'}); assert.equal((await game()).s.v[t1], 1, 'clic droit : en arrière');
            await page.keyboard.press('x'); assert.equal((await game()).s.v[t1], 2, 'X : herbe au clavier');
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Cases fausses : 1/); await page.waitForSelector('.jtt-c.is-wrong');
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[t1], 1, 'le conseil corrige'); assert.equal(g.hintsLeft, 2);
            await page.click('[data-jtt-grass]'); g = await game(); assert.ok(g.s.v.filter(v => v === 2).length > 0, 'herbe sûre'); assert.ok(g.s.v.every((v, i) => v !== 2 || !g0.s.sol[i]));
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v.filter(v => v === 2).length, 0); assert.equal(g.undos, 1);
            await rules(/ne se touchent jamais/);
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jtt-board');
            assert.equal((await game()).s.v[t1], 1, 'partie reprise');
            await fresh('tentes'); await page.click('[data-jf-seg="size"][data-v="6"]'); await page.click('[data-jf-seg="level"][data-v="moyen"]'); const g1 = await startGame('tentes');
            for (let i = 0; i < 36; i++) if (g1.s.sol[i] && !g1.s.given[i]) { await page.focus(`.jtt-board [data-i="${i}"]`); await page.keyboard.press('t'); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Chaque arbre a sa tente/);
            assert.equal((await rec('tentes', '6-moyen')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'tentes.png'), fullPage: true});
            watch = false;
        });
        await t('➗ cages : résultats affichés, chiffre au pavé et au clavier, notes, ✓, 💡, ↶, sans opération, grille finie avec record', async () => {
            await fresh('cages'); await page.click('[data-jf-seg="size"][data-v="4"]'); await page.click('[data-jf-seg="level"][data-v="moyen"]'); await page.click('[data-jf-seg="ops"][data-v="1"]'); const g0 = await startGame('cages'); watch = true;
            assert.equal(await page.$$eval('.jcg-board .jcg-c', l => l.length), 16);
            assert.equal(await page.$$eval('.jcg-board .jcg-t', l => l.length), g0.s.cages.length, 'un résultat par cage');
            const labels = await page.$$eval('.jcg-board .jcg-t', l => l.map(x => x.textContent).join(' ')); assert.ok(g0.s.cages.every(cg => cg.op === '=' || /[+−×÷]/.test(labels)), labels);
            const a = g0.s.given.indexOf(0), bad = g0.s.sol[a] === 4 ? 3 : 4;
            await page.click(`.jcg-board [data-i="${a}"]`); await page.click(`[data-jcg-d="${bad}"]`); assert.equal((await game()).s.v[a], bad);
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Chiffres faux : 1/);
            await page.click('[data-jcg-notes]'); const b2 = g0.s.given.findIndex((v, i) => !v && i !== a); await page.click(`.jcg-board [data-i="${b2}"]`); await page.keyboard.press('1'); await page.keyboard.press('3');
            assert.equal((await game()).s.notes[b2], 10, 'deux notes'); await page.keyboard.press('n');
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[a], g0.s.sol[a], 'le conseil corrige');
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[a], bad);
            await rules(/cages/);
            await fresh('cages'); await page.click('[data-jf-seg="size"][data-v="4"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g1 = await startGame('cages');
            for (let i = 0; i < 16; i++) if (!g1.s.given[i]) { await page.click(`.jcg-board [data-i="${i}"]`); await page.keyboard.press(String(g1.s.sol[i])); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Toutes les cages sont justes/); assert.equal((await rec('cages', '4-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'cages.png'), fullPage: true});
            await fresh('cages'); await page.click('[data-jf-seg="ops"][data-v="0"]'); const g2 = await startGame('cages'); assert.equal(g2.s.noOps, true);
            const lab2 = await page.$$eval('.jcg-board .jcg-t', l => l.map(x => x.textContent).join('')); assert.ok(!/[+−×÷]/.test(lab2), 'sans opération : le nombre seul');
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); await page.selectOption('select[name="variant"]', 'cages'); await page.click('[data-jf-seg="ops"][data-v="1"]');
            watch = false;
        });
        await t('⭐ étoiles : zones en couleur, toucher (étoile, point, vide), voisines en rouge, points autour, ✓, 💡, ↶, grille finie avec record, 2 étoiles', async () => {
            await fresh('etoiles'); await page.click('[data-jf-seg="grid"][data-v="5-1"]'); await page.click('[data-jf-seg="level"][data-v="difficile"]'); const g0 = await startGame('etoiles'); watch = true;
            assert.equal(await page.$$eval('.jet-board .jet-c', l => l.length), 25);
            assert.equal(new Set(await page.$$eval('.jet-board .jet-c', l => l.map(x => x.style.getPropertyValue('--zc')))).size, 5, '5 zones de couleur');
            const s1 = g0.s.sol.findIndex(Boolean), nbr = nb(5, s1, true)[0];
            await page.click(`.jet-board [data-i="${s1}"]`); assert.equal((await game()).s.v[s1], 1);
            await page.click(`.jet-board [data-i="${nbr}"]`); await page.waitForSelector(`.jet-board [data-i="${nbr}"].is-bad`);
            await page.click(`.jet-board [data-i="${nbr}"]`, {button: 'right'}); assert.equal((await game()).s.v[nbr], 0, 'clic droit : en arrière');
            await page.click('[data-jet-dots]'); let g = await game(); nb(5, s1, true).forEach(x => assert.equal(g.s.v[x], 2));
            await page.focus(`.jet-board [data-i="${s1}"]`); await page.keyboard.press('p'); assert.equal((await game()).s.v[s1], 2, 'P : un point au clavier');
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Cases fausses : 1/);
            await page.click('[data-jp-hint]'); g = await game(); assert.equal(g.s.v[s1], 1, 'le conseil corrige');
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[s1], 2); assert.equal(g.undos, 1);
            await rules(/jamais/);
            await fresh('etoiles'); await page.click('[data-jf-seg="grid"][data-v="6-1"]'); await page.click('[data-jf-seg="level"][data-v="moyen"]'); const g1 = await startGame('etoiles');
            for (let i = 0; i < 36; i++) if (g1.s.sol[i]) { await page.focus(`.jet-board [data-i="${i}"]`); await page.keyboard.press('e'); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Toutes les étoiles/); assert.equal((await rec('etoiles', '6-1-moyen')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'etoiles.png'), fullPage: true});
            await fresh('etoiles'); await page.click('[data-jf-seg="grid"][data-v="10-2"]'); const g2 = await startGame('etoiles'); assert.equal(g2.s.k, 2); assert.equal(g2.s.n, 10);
            assert.match(await page.textContent('.jp-panel'), /sur 20/);
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await fresh('tentes'); await startGame('tentes'); await page.click('.jtt-board button[data-i]');
            await fresh('etoiles'); await startGame('etoiles'); await page.click('[data-jp-hint]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await page.evaluate(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    await fresh(k); await page.waitForTimeout(100);
                    if (theme && k === 'tentes') await page.click('[data-jf-seg="size"][data-v="12"]');
                    if (theme && k === 'cages') await page.click('[data-jf-seg="size"][data-v="7"]');
                    if (theme && k === 'etoiles') await page.click('[data-jf-seg="grid"][data-v="10-2"]');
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
            assert.ok(opts.includes('⛺ Tents and trees') && opts.includes('➗ Cage arithmetic') && opts.includes('⭐ Hidden stars'), opts.join(' | '));
            const texts = () => p.evaluate(() => {
                const el = document.querySelector('.goose-page'), out = new Set(), skip = 'script, style, textarea, svg text, .jf-player input, .side-button strong, .ui-avatar, [data-jf-sub]';
                const tw = document.createTreeWalker(el, 5); let n = el;
                do { if (n.nodeType === 1) { if (n.closest(skip) || n.closest('[hidden]')) continue; ['title', 'placeholder', 'aria-label'].forEach(a => n.getAttribute(a) && out.add(n.getAttribute(a))); } else if (n.nodeType === 3 && !n.parentElement.closest(skip) && !n.parentElement.closest('[hidden]')) { const s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (s) out.add(s); } } while ((n = tw.nextNode()));
                return [...out];
            });
            const bad = {};
            for (const k of KEYS) {
                if (!await p.$('select[name="variant"]')) { await p.click('[data-jf-new]'); await p.waitForSelector('select[name="variant"]'); }
                await p.selectOption('select[name="variant"]', k); await p.waitForSelector(`.jf-${k} #jf-setup-form`); await p.waitForTimeout(200);
                let left = (await texts()).filter(isFr); if (left.length > 3) bad[`préparation ${k}`] = left;
                await p.click('#jf-setup-form [type=submit]'); await p.waitForSelector('[data-jf-play] .jp-bar', {timeout: 20000}); await p.waitForTimeout(300);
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
