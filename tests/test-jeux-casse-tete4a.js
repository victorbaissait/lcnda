'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 3 casse-tête solo de la 3e série : ➰ La boucle, 🏝 Îles et mer, 🌑 Ombres.
 *     node tests/test-jeux-casse-tete4a.js          (SHOTS=dossier pour garder des captures, NOBROWSER=1 pour la partie Node seule)
 * 1. Les moteurs sans écran (require) : chaque grille générée (toutes les tailles, tous les niveaux) respecte les règles et n'a qu'UNE
 *    solution, comptée par un solveur indépendant écrit ici (pas celui du jeu ; la boucle jusqu’à 8 × 8), et par le solveur du jeu
 *    (sans coupure) partout ; ✓ (cases fausses), conflits, 💡 jusqu'à la fin.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 3 jeux dans « Jeu ▾ », une partie de chacun gagnée à la
 *    souris (✓, 💡, ↶, clic droit, clavier, règles, record), partie gardée et reprise, aucun POST, kiosque, 390 px clair et sombre sans
 *    débordement, anglais, aucune erreur JavaScript.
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
const C = require('../assets/js/app-jeu-casse-tete4a-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const LV = ['facile', 'moyen', 'difficile'];
const nb = (i, n) => { const r = Math.floor(i / n), c = i % n, o = []; if (r) o.push(i - n); if (r < n - 1) o.push(i + n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
/** les cases w[i] truthy se tiennent-elles (écrit ici, pas celui du jeu) */
const linked = (w, n) => { const all = w.map((x, i) => (x ? i : -1)).filter(i => i >= 0); if (!all.length) return false; const seen = new Set([all[0]]), todo = [all[0]]; while (todo.length) { const i = todo.pop(); for (const j of nb(i, n)) if (w[j] && !seen.has(j)) { seen.add(j); todo.push(j); } } return seen.size === all.length; };

(async () => {
    console.log('➰ La boucle (moteur)');
    const B = C.boucle;
    /** à partir des traits : une seule boucle fermée ? et les chiffres respectés ? */
    const blCheck = (s, lines) => {
        const T = B.topo(s.W, s.H), deg = Array(T.V).fill(0), adj = Array.from({length: T.V}, () => []);
        lines.forEach((x, e) => { if (x) { const [a, b] = T.edgeVerts[e]; deg[a]++; deg[b]++; adj[a].push(b); adj[b].push(a); } });
        if (deg.some(d => d !== 0 && d !== 2)) return false;
        const start = deg.findIndex(d => d === 2); if (start < 0) return false;
        const seen = new Set([start]), todo = [start]; while (todo.length) { const v = todo.pop(); for (const w of adj[v]) if (!seen.has(w)) { seen.add(w); todo.push(w); } }
        if (seen.size !== deg.filter(Boolean).length) return false;
        return s.clue.every((k, i) => k < 0 || T.cellEdges[i].filter(e => lines[e]).length === k);
    };
    /** compter les solutions (jusqu'à 2) autrement : chaque case est dedans ou dehors ; la boucle est le bord du dedans */
    const blCount = s => {
        const W = s.W, H = s.H, N = W * H, ins = Array(N).fill(0); let found = 0;
        const at = (r, c) => (r < 0 || c < 0 || r >= H || c >= W ? 0 : ins[r * W + c]);
        const clueOk = (r, c) => { const k = s.clue[r * W + c]; if (k < 0) return true; const me = ins[r * W + c]; return [at(r - 1, c), at(r + 1, c), at(r, c - 1), at(r, c + 1)].filter(x => x !== me).length === k; };
        const pinch = (r, c) => { const a = at(r - 1, c - 1), b = at(r - 1, c), d = at(r, c - 1), e = at(r, c); return (a && e && !b && !d) || (b && d && !a && !e); };
        const go = k => {
            if (found > 1) return;
            if (k === N) {
                for (let c = 0; c < W; c++) if (!clueOk(H - 1, c)) return;
                for (let r = 0; r <= H; r++) for (let c = 0; c <= W; c++) if (pinch(r, c)) return;
                if (!linked(ins, W)) return; // le dedans d'un seul tenant
                // le dehors : chaque case dehors rejoint le bord (pas de trou)
                const out = new Set(), todo = []; for (let i = 0; i < N; i++) { const r = Math.floor(i / W), c = i % W; if (!ins[i] && (r === 0 || c === 0 || r === H - 1 || c === W - 1)) { out.add(i); todo.push(i); } }
                while (todo.length) { const i = todo.pop(); for (const j of nb(i, W)) if (!ins[j] && !out.has(j)) { out.add(j); todo.push(j); } }
                if (out.size !== ins.filter(x => !x).length) return;
                found++; return;
            }
            const r = Math.floor(k / W), c = k % W;
            for (const v of [0, 1]) {
                ins[k] = v;
                if (r > 0 && !clueOk(r - 1, c)) continue;
                if (r > 0 && c > 0 && pinch(r, c)) continue;
                if (r > 0 && c === W - 1 && pinch(r, c + 1)) continue;
                go(k + 1);
            }
            ins[k] = 0;
        };
        go(0); return found;
    };
    await t('toutes les tailles et tous les niveaux : une seule boucle, chiffres justes, une seule solution', () => {
        for (const n of B.SIZES) for (const lv of LV) for (let k = 0; k < (n <= 7 ? 2 : 1); k++) {
            const t0 = Date.now(), s = B.create(n, lv, L.rng(`bl${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 6000, `${n} ${lv} : ${Date.now() - t0} ms`);
            assert.ok(blCheck(s, s.sol), `${n} ${lv} : la solution est une seule boucle qui respecte les chiffres`);
            assert.ok(s.clue.some(x => x >= 0) && s.clue.some(x => x < 0), 'des chiffres, pas partout');
            if (n <= 8) assert.equal(blCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
            const sols = B.solve(B.topo(n, n), s.clue, {limit: 2, maxNodes: 500000}); assert.equal(sols.length, 1, `${n} ${lv}`); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
            assert.ok(s.e.every(v => v === 0));
        }
        assert.deepEqual(B.create(7, 'moyen', L.rng('a')).clue, B.create(7, 'moyen', L.rng('a')).clue, 'même graine, même grille');
        const f = B.create(8, 'facile', L.rng('f')), d = B.create(8, 'difficile', L.rng('f'));
        assert.ok(f.clue.filter(x => x >= 0).length > d.clue.filter(x => x >= 0).length, 'facile : plus de chiffres que difficile');
    });
    await t('trait, croix, traits faux, conflits, boucle fermée trop tôt, conseil jusqu’à la fin', () => {
        const s = B.create(5, 'facile', L.rng('p')), T = B.topo(5, 5), bad = s.sol.findIndex(x => !x), good = s.sol.indexOf(1);
        B.cycle(s, bad); assert.equal(s.e[bad], 1); assert.deepEqual(B.wrong(s), [bad]);
        B.cycle(s, bad); assert.equal(s.e[bad], 2, 'puis une croix'); assert.deepEqual(B.wrong(s), []);
        B.cycle(s, bad); assert.equal(s.e[bad], 0, 'puis rien'); B.cycle(s, bad, true); assert.equal(s.e[bad], 2, 'en arrière : la croix');
        B.set(s, good, 2); assert.deepEqual(B.wrong(s), [good], 'une croix sur la boucle est fausse'); B.set(s, good, 1); assert.equal(s.e[good], 1);
        B.set(s, good, 1); assert.equal(s.e[good], 0, 'le même trait l’efface');
        // trois traits à un point : rouge ; une petite boucle fermée à part : signalée
        const t2 = {...s, e: Array(T.E).fill(0)}, v = T.vertEdges.findIndex(l => l.length === 4);
        T.vertEdges[v].slice(0, 3).forEach(e => { t2.e[e] = 1; }); assert.deepEqual(B.conflicts(t2).verts, [v]);
        const sq = {...s, e: Array(T.E).fill(0)}; T.cellEdges[0].forEach(e => { sq.e[e] = 1; }); sq.e[T.cellEdges[12][0]] = 1; assert.equal(B.closedTooSoon(sq), true);
        const zero = s.clue.findIndex(k => k >= 0 && k < 4); const z = {...s, e: Array(T.E).fill(0)}; T.cellEdges[zero].forEach(e => { z.e[e] = 1; }); assert.ok(B.conflicts(z).cells.includes(zero), 'chiffre dépassé');
        s.e[bad] = 1; let k = 0, logic = 0;
        while (!B.won(s) && k++ < 200) { const h = B.hint(s); assert.ok(h); if (h.logic) logic++; s.e[h.e] = h.v; }
        assert.ok(B.won(s)); assert.ok(logic > 0, 'des conseils déduits'); assert.ok(blCheck(s, s.e.map(x => (x === 1 ? 1 : 0))));
    });

    console.log('🏝 Îles et mer (moteur)');
    const I = C.iles;
    const ilRules = (s, sea) => {
        const n = s.n; if (sea.some((x, i) => x && s.num[i])) return false;
        for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const i = r * n + c; if (sea[i] && sea[i + 1] && sea[i + n] && sea[i + n + 1]) return false; }
        if (!linked(sea, n)) return false;
        const seen = new Set();
        for (let i = 0; i < n * n; i++) {
            if (sea[i] || seen.has(i)) continue;
            const grp = [i], todo = [i]; seen.add(i); while (todo.length) { const x = todo.pop(); for (const j of nb(x, n)) if (!sea[j] && !seen.has(j)) { seen.add(j); grp.push(j); todo.push(j); } }
            const nums = grp.filter(x => s.num[x]); if (nums.length !== 1 || s.num[nums[0]] !== grp.length) return false;
        }
        return true;
    };
    /** compter les solutions (jusqu'à 2), case par case : mer ou terre ; pas de 2 × 2 de mer ; une île fermée = un chiffre, la bonne taille */
    const ilCount = s => {
        const n = s.n, N = n * n, sea = Array(N).fill(-1); let found = 0;
        const go = k => {
            if (found > 1) return;
            if (k === N) { if (ilRules(s, sea.map(x => x === 1))) found++; return; }
            const r = Math.floor(k / n), c = k % n;
            for (const v of s.num[k] ? [0] : [0, 1]) {
                sea[k] = v;
                if (v && r && c && sea[k - 1] === 1 && sea[k - n] === 1 && sea[k - n - 1] === 1) continue;
                // une île de la rangée du dessus, maintenant fermée, doit être juste ; une île ouverte : pas plus d'un chiffre ni trop grande
                if (r && !ilPartial(s, sea, k)) continue;
                go(k + 1);
            }
            sea[k] = -1;
        };
        go(0); return found;
    };
    const ilPartial = (s, sea, k) => {
        const n = s.n, i0 = k - n; if (sea[i0] !== 0) return true;
        const grp = [i0], seen = new Set([i0]), todo = [i0]; let open = false;
        while (todo.length) { const x = todo.pop(); for (const j of nb(x, n)) { if (sea[j] === -1) open = true; else if (sea[j] === 0 && !seen.has(j)) { seen.add(j); grp.push(j); todo.push(j); } } }
        const nums = grp.filter(x => s.num[x]);
        if (nums.length > 1 || (nums.length && grp.length > s.num[nums[0]])) return false;
        if (!open && (nums.length !== 1 || grp.length !== s.num[nums[0]])) return false;
        return true;
    };
    await t('toutes les tailles et tous les niveaux : îles justes, mer d’un seul tenant sans 2 × 2, une seule solution', () => {
        for (const n of I.SIZES) for (const lv of LV) for (let k = 0; k < 2; k++) {
            const t0 = Date.now(), s = I.create(n, lv, L.rng(`il${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 6000, `${n} ${lv} : ${Date.now() - t0} ms`);
            assert.ok(ilRules(s, s.sol.map(Boolean)), `${n} ${lv} : la solution respecte les règles`);
            assert.equal(ilCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
            const sols = I.solve(s, {limit: 2, maxNodes: 500000}); assert.equal(sols.length, 1); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
        }
        assert.deepEqual(I.create(7, 'moyen', L.rng('a')).num, I.create(7, 'moyen', L.rng('a')).num, 'même graine, même grille');
    });
    await t('mer, point, cases fausses, 2 × 2 et île trop grande en rouge, conseil jusqu’à la fin', () => {
        const s = I.create(5, 'moyen', L.rng('p')), land = s.sol.findIndex((x, i) => !x && !s.num[i]), clue = s.num.findIndex(Boolean), sea = s.sol.indexOf(1);
        assert.equal(I.cycle(s, clue), false, 'pas sur un chiffre');
        if (land >= 0) { I.cycle(s, land); assert.equal(s.v[land], 1); assert.deepEqual(I.wrong(s), [land]); I.cycle(s, land); assert.equal(s.v[land], 2); assert.deepEqual(I.wrong(s), []); I.cycle(s, land, true); assert.equal(s.v[land], 1); s.v[land] = 0; }
        I.cycle(s, sea, true); assert.equal(s.v[sea], 2); assert.deepEqual(I.wrong(s), [sea]); s.v[sea] = 0;
        const sq = {...s, v: s.v.slice()}; [0, 1, 5, 6].forEach(i => { if (!s.num[i]) sq.v[i] = 1; }); if ([0, 1, 5, 6].every(i => !s.num[i])) assert.ok([0, 1, 5, 6].every(i => I.conflicts(sq).includes(i)), '2 × 2 de mer');
        const big = {...s, v: s.v.slice()}; nb(clue, 5).forEach(j => { if (!s.num[j]) big.v[j] = 2; }); if (s.num[clue] === 1 && nb(clue, 5).some(j => !s.num[j])) assert.ok(I.conflicts(big).includes(clue), 'île trop grande');
        let k = 0; while (!I.won(s) && k++ < 100) { const h = I.hint(s); assert.ok(h); s.v[h.i] = h.v; }
        assert.ok(I.won(s)); assert.deepEqual(I.wrong(s), []); assert.deepEqual(I.conflicts(s).filter(i => s.v[i] === 1), []);
    });

    console.log('🌑 Ombres (moteur)');
    const O = C.ombres;
    const omRules = (s, blk) => {
        const n = s.n;
        for (let i = 0; i < n * n; i++) if (blk[i] && nb(i, n).some(j => blk[j])) return false;
        for (let a = 0; a < n; a++) { const row = [], col = []; for (let b = 0; b < n; b++) { if (!blk[a * n + b]) row.push(s.num[a * n + b]); if (!blk[b * n + a]) col.push(s.num[b * n + a]); } if (new Set(row).size !== row.length || new Set(col).size !== col.length) return false; }
        if (!linked(blk.map(x => !x), n)) return false;
        // une case noire : son chiffre se retrouve en blanc dans sa ligne ou sa colonne
        return blk.every((x, i) => { if (!x) return true; const r = Math.floor(i / n), c = i % n; for (let j = 0; j < n; j++) { if (!blk[r * n + j] && s.num[r * n + j] === s.num[i]) return true; if (!blk[j * n + c] && s.num[j * n + c] === s.num[i]) return true; } return false; });
    };
    /** compter les solutions (jusqu'à 2) : seules les cases qui ont un double peuvent être noires ; jamais deux noires voisines ; ligne finie sans double */
    const omCount = s => {
        const n = s.n, N = n * n, blk = Array(N).fill(0); let found = 0;
        const dup = s.num.map((d, i) => { const r = Math.floor(i / n), c = i % n; for (let j = 0; j < n; j++) { if (j !== c && s.num[r * n + j] === d) return true; if (j !== r && s.num[j * n + c] === d) return true; } return false; });
        const go = k => {
            if (found > 1) return;
            if (k === N) { if (omRules(s, blk)) found++; return; }
            const r = Math.floor(k / n), c = k % n;
            for (const v of dup[k] ? [0, 1] : [0]) {
                blk[k] = v;
                if (v && ((c && blk[k - 1]) || (r && blk[k - n]))) continue;
                if (c === n - 1) { const row = []; for (let j = 0; j < n; j++) if (!blk[r * n + j]) row.push(s.num[r * n + j]); if (new Set(row).size !== row.length) continue; }
                go(k + 1);
            }
            blk[k] = 0;
        };
        go(0); return found;
    };
    await t('toutes les tailles et tous les niveaux : règles respectées, une seule solution', () => {
        for (const n of O.SIZES) for (const lv of LV) for (let k = 0; k < 2; k++) {
            const t0 = Date.now(), s = O.create(n, lv, L.rng(`om${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 6000, `${n} ${lv} : ${Date.now() - t0} ms`);
            assert.ok(s.num.every(d => d >= 1 && d <= n)); assert.ok(omRules(s, s.sol), `${n} ${lv} : la solution respecte les règles`);
            assert.equal(omCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
            const sols = O.solve(s, {limit: 2, maxNodes: 500000}); assert.equal(sols.length, 1); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
        }
        const f = O.create(8, 'facile', L.rng('f')), d = O.create(8, 'difficile', L.rng('f'));
        assert.ok(f.sol.filter(Boolean).length < d.sol.filter(Boolean).length, 'difficile : plus de cases noires');
    });
    await t('noire, rond, cases fausses, voisines noires et doubles en rouge, blanches coupées, conseil jusqu’à la fin', () => {
        const s = O.create(6, 'moyen', L.rng('p')), n = 6, b = s.sol.indexOf(1), w = s.sol.findIndex(x => !x);
        O.cycle(s, w); assert.equal(s.v[w], 1); assert.deepEqual(O.wrong(s), [w]); O.cycle(s, w); assert.equal(s.v[w], 2); assert.deepEqual(O.wrong(s), []); s.v[w] = 0;
        const adj = {...s, v: s.v.slice()}; adj.v[b] = 1; adj.v[nb(b, n)[0]] = 1; assert.ok(O.conflicts(adj).includes(b), 'deux noires voisines');
        const peers = O.peers(n, s.num), x = s.num.findIndex((_, i) => peers[i].length); const dd = {...s, v: s.v.slice()}; dd.v[x] = 2; dd.v[peers[x][0]] = 2; assert.ok(O.conflicts(dd).includes(x), 'deux ronds au même chiffre');
        const cut = {...s, v: s.v.slice()}; cut.v[1] = 1; cut.v[n] = 1; assert.equal(O.linked(cut), false, 'le coin est coupé');
        assert.ok(O.doubles(s) > 0);
        let k = 0, logic = 0; while (!O.won(s) && k++ < 100) { const h = O.hint(s); assert.ok(h); if (h.logic) logic++; s.v[h.i] = h.v; }
        assert.ok(O.won(s)); assert.ok(logic > 0); assert.equal(O.doubles(s), 0); assert.ok(O.linked(s));
    });

    await t('chaque texte des fichiers des jeux a sa traduction dans les 7 langues', () => {
        const X = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const f = path.join(__dirname, '..', 'assets/js/app-jeu-casse-tete4a.js'), src = fs.readFileSync(f, 'utf8');
        const extra = ['➰ La boucle', '🏝 Îles et mer', '🌑 Ombres'];
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const dict = X.loadDict(l), miss = []; let m;
            const rx = /\bi18n\(\s*'((?:[^'\\]|\\.)*)'/g;
            while ((m = rx.exec(src))) { const s = un(m[1]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(s); }
            const rk = /\b(desc|label|title|short|eyebrow|rulesHint|namePh|name|hint|fieldsTitle|wonTxt|tip):\s*'((?:[^'\\]|\\.)*)'/g;
            while ((m = rk.exec(src))) { const s = un(m[2]); if (/\p{L}{2}/u.test(s) && dict[s] == null) miss.push(s); }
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-casse-tete4a-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
for ($i = 0; $i < 10; $i++) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Ancêtre' . $i, 'VALOMBRE', $i % 2 ? 'female' : 'male', 'deceased']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['boucle', 'iles', 'ombres'];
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
        const small = async key => { await page.click('[data-jf-seg="size"][data-v="5"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); return startGame(key); };
        /** le milieu d'un trait de la boucle, en coordonnées de la page */
        const edgeXY = e => J(e => {
            const s = window.LCNDA_JEUX_FAMILLE._games()[0].s, T = window.LCNDA_CASSE_TETE4A.boucle.topo(s.W, s.H), [a, b] = T.edgeVerts[e];
            const g = document.querySelector('.jbl-cells').getBoundingClientRect(), cell = parseFloat(getComputedStyle(document.querySelector('.jbl-board')).getPropertyValue('--cell'));
            const x = (a % (s.W + 1) + b % (s.W + 1)) / 2, y = (Math.floor(a / (s.W + 1)) + Math.floor(b / (s.W + 1))) / 2;
            return [g.left + x * cell, g.top + y * cell];
        }, e);
        const vertXY = v => J(v => {
            const s = window.LCNDA_JEUX_FAMILLE._games()[0].s, g = document.querySelector('.jbl-cells').getBoundingClientRect(), cell = parseFloat(getComputedStyle(document.querySelector('.jbl-board')).getPropertyValue('--cell'));
            return [g.left + (v % (s.W + 1)) * cell, g.top + Math.floor(v / (s.W + 1)) * cell];
        }, v);
        const tapEdge = async (e, opt) => { const [x, y] = await edgeXY(e); await page.mouse.click(x, y, opt); };

        await t('les 3 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'kakuro', 'sudoku', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('➰ la boucle : toucher (trait, croix, rien), clic droit, clavier, glisser, ✓, 💡, ↶, partie reprise, boucle finie avec record', async () => {
            await setup('boucle'); const g0 = await small('boucle'); watch = true;
            const T = C.boucle.topo(5, 5);
            assert.equal(await page.$$eval('.jbl-cells .jbl-c', l => l.length), 25);
            assert.equal(await page.$$eval('.jbl-cells .jbl-c', l => l.filter(b => b.textContent.trim()).length), g0.s.clue.filter(k => k >= 0).length, 'les chiffres');
            const bad = g0.s.sol.findIndex(x => !x);
            await tapEdge(bad); assert.equal((await game()).s.e[bad], 1, 'un trait');
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /faux : 1/); await page.waitForSelector('.jbl-l.is-wrong', {state: 'attached'});
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.e[bad], 0, 'le conseil corrige'); assert.equal(g.hintsLeft, 2);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.e[bad], 1); assert.equal(g.undos, 1);
            await tapEdge(bad); assert.equal((await game()).s.e[bad], 2, 'puis une croix'); await tapEdge(bad); assert.equal((await game()).s.e[bad], 0, 'puis rien');
            await tapEdge(bad, {button: 'right'}); assert.equal((await game()).s.e[bad], 2, 'clic droit : une croix');
            // clavier : Maj + flèche = un trait sur ce côté de la case
            await page.focus('.jbl-cells [data-i="0"]'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowUp');
            assert.equal((await game()).s.e[T.cellEdges[1][0]], 1, 'Maj + flèche : le trait du haut de la 2e case');
            await page.keyboard.press('Alt+ArrowDown'); assert.equal((await game()).s.e[T.cellEdges[1][1]], 2, 'Alt + flèche : une croix');
            // glisser du point 0 au point 2 (deux traits du haut)
            const [x0, y0] = await vertXY(0), [x2, y2] = await vertXY(2), before = (await game()).s.e.slice();
            await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move((x0 + x2) / 2, y0, {steps: 6}); await page.mouse.move(x2, y2, {steps: 6}); await page.mouse.up();
            g = await game(); assert.equal(g.s.e[T.hE(0, 0)], 1); assert.equal(g.s.e[T.hE(0, 1)], 1, 'glisser : deux traits');
            await page.click('[data-jp-undo]'); assert.equal((await game()).s.e[T.hE(0, 0)], before[T.hE(0, 0)], 'un seul ↶ pour tout le glissé');
            await rules(/une seule boucle fermée/);
            g = await game(); const snap = g.s.e.slice();
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jbl-board');
            assert.deepEqual((await game()).s.e, snap, 'partie reprise');
            await fresh('boucle'); const g1 = await small('boucle');
            for (const [e, x] of g1.s.sol.entries()) if (x) await tapEdge(e);
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /bouclée/);
            assert.equal((await rec('boucle', '5-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'boucle.png'), fullPage: true});
            watch = false;
        });
        await t('🏝 îles et mer : clic (mer, point, vide), clic droit, clavier, ✓, 💡, ↶, toute la mer trouvée avec record', async () => {
            await fresh('iles'); const g0 = await small('iles'); watch = true;
            assert.equal(await page.$$eval('.jil-board .jil-c', l => l.length), 25);
            assert.equal(await page.$$eval('.jil-board .jil-c.is-given', l => l.length), g0.s.num.filter(Boolean).length);
            const clue = g0.s.num.findIndex(Boolean); await page.click(`.jil-board [data-i="${clue}"]`); assert.equal((await game()).s.v[clue], 0, 'un chiffre ne change pas');
            const land = g0.s.sol.findIndex((x, i) => !x && !g0.s.num[i]), sea = g0.s.sol.indexOf(1), wrongI = land >= 0 ? land : sea;
            if (land >= 0) await page.click(`.jil-board [data-i="${land}"]`); else await page.click(`.jil-board [data-i="${sea}"]`, {button: 'right'});
            assert.equal((await game()).s.v[wrongI], land >= 0 ? 1 : 2);
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Cases fausses : 1/);
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[wrongI], land >= 0 ? 2 : 1, 'le conseil corrige'); assert.equal(g.hintsLeft, 2);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[wrongI], land >= 0 ? 1 : 2); assert.equal(g.undos, 1);
            await page.focus(`.jil-board [data-i="${wrongI}"]`); await page.keyboard.press('Backspace'); assert.equal((await game()).s.v[wrongI], 0, '⌫ efface');
            await page.keyboard.press('Enter'); assert.equal((await game()).s.v[wrongI], 1, 'Entrée : mer');
            await rules(/carré 2 × 2/);
            await fresh('iles'); const g1 = await small('iles');
            for (const [i, x] of g1.s.sol.entries()) if (x) await page.click(`.jil-board [data-i="${i}"]`);
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Toute la mer/);
            assert.equal((await rec('iles', '5-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'iles.png'), fullPage: true});
            watch = false;
        });
        await t('🌑 ombres : clic (noire, rond, vide), voisines noires en rouge, ✓, 💡, ↶, plus aucun double avec record', async () => {
            await fresh('ombres'); const g0 = await small('ombres'); watch = true;
            assert.equal(await page.$$eval('.jom-board .jom-c', l => l.length), 25);
            const w = g0.s.sol.findIndex(x => !x), b = g0.s.sol.indexOf(1);
            await page.click(`.jom-board [data-i="${w}"]`); assert.equal((await game()).s.v[w], 1);
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Cases fausses : 1/);
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[w], 2, 'le conseil corrige (rond)');
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[w], 1); assert.equal(g.undos, 1);
            await page.click(`.jom-board [data-i="${w}"]`, {button: 'right'}); assert.equal((await game()).s.v[w], 0, 'clic droit : en arrière');
            const nbB = nb(b, 5)[0]; await page.click(`.jom-board [data-i="${b}"]`); await page.click(`.jom-board [data-i="${nbB}"]`); await page.waitForSelector(`.jom-board [data-i="${b}"].is-bad`);
            await page.click(`.jom-board [data-i="${nbB}"]`, {button: 'right'});
            await rules(/jamais par un côté/);
            await fresh('ombres'); const g1 = await small('ombres');
            for (const [i, x] of g1.s.sol.entries()) if (x) await page.click(`.jom-board [data-i="${i}"]`);
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Plus aucun chiffre/);
            assert.equal((await rec('ombres', '5-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'ombres.png'), fullPage: true});
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await fresh('ombres'); await startGame('ombres'); await page.click('.jom-board [data-i="0"]');
            await fresh('boucle'); await startGame('boucle'); await page.click('[data-jp-hint]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await page.evaluate(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    await fresh(k); await page.waitForTimeout(100);
                    if (theme) await page.click(`[data-jf-seg="size"][data-v="${k === 'boucle' ? 10 : 9}"]`);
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
            assert.ok(opts.includes('➰ The loop') && opts.includes('🏝 Islands and sea') && opts.includes('🌑 Shadows'), opts.join(' | '));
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
