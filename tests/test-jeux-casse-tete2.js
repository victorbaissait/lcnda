'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Test des 5 casse-tête solo de la 2e série : ∑ Kakuro, 🌉 Les ponts entre les îles, 🔲 Grille binaire, ≶ Plus grand, plus petit, 🚗 Embouteillage.
 *     node tests/test-jeux-casse-tete2.js          (SHOTS=dossier pour garder des captures, NOBROWSER=1 pour la partie Node seule)
 * 1. Les moteurs sans écran (require) : chaque grille générée (toutes les tailles, tous les niveaux) est juste et n'a qu'UNE solution,
 *    comptée par un solveur indépendant écrit ici (pas celui du jeu) quand la taille le permet ; ✓ (cases fausses), 💡 jusqu'à la fin ;
 *    les 36 niveaux d'embouteillage sont tous résolus par un parcours en largeur écrit ici, et le minimum affiché est le bon.
 * 2. Le navigateur, sur une petite généalogie servie par un vrai « php -S » : les 5 jeux dans « Jeu ▾ », une partie de chacun gagnée à la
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
const C = require('../assets/js/app-jeu-casse-tete3-moteur.js');

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { if (process.env.ONLY && !name.includes(process.env.ONLY)) return; try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
const LV = ['facile', 'moyen', 'difficile'];

(async () => {
    console.log('∑ Kakuro (moteur)');
    const K = C.kakuro;
    /** compter les solutions (jusqu'à 2), case par case, sans les combinaisons du jeu */
    const kkCount = s => {
        const {runs, of} = K.runs(s.N, s.white, s.down, s.right), v = s.v.slice(), cells = s.white.map((w, i) => (w && !v[i] ? i : -1)).filter(i => i >= 0);
        let found = 0;
        const okRun = run => { const vals = run.cells.map(i => v[i]).filter(Boolean); if (new Set(vals).size !== vals.length) return false; const sum = vals.reduce((a, b) => a + b, 0), left = run.cells.length - vals.length; return left ? sum + left <= run.sum && sum + 9 * left >= run.sum : sum === run.sum; };
        const go = k => { if (found > 1) return; if (k === cells.length) { found++; return; } const i = cells[k]; for (let d = 1; d <= 9; d++) { v[i] = d; if (of[i].every(x => okRun(runs[x]))) go(k + 1); } v[i] = 0; };
        go(0); return found;
    };
    await t('toutes les tailles et tous les niveaux : suites de 2 cases ou plus, sommes justes, sans doublon, une seule solution', () => {
        for (const n of K.SIZES) for (const lv of LV) for (let k = 0; k < 2; k++) {
            const t0 = Date.now(), s = K.create(n, lv, L.rng(`kk${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 6000, `${n} ${lv} : ${Date.now() - t0} ms`);
            const {runs} = K.runs(s.N, s.white, s.down, s.right);
            for (const run of runs) {
                assert.ok(run.cells.length >= 2, 'pas de suite d’une case');
                const ds = run.cells.map(i => s.sol[i]); assert.equal(new Set(ds).size, ds.length, 'sans doublon'); assert.ok(ds.every(d => d >= 1 && d <= 9));
                assert.equal(ds.reduce((a, b) => a + b, 0), run.sum, 'somme juste');
            }
            s.v.forEach((v, i) => { if (v) { assert.equal(s.given[i], 1); assert.equal(v, s.sol[i]); } });
            if (n <= 7) assert.equal(kkCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
            const sols = K.solve(s, {limit: 2, fixed: s.v}); assert.equal(sols.length, 1); assert.ok(!sols.cut); assert.deepEqual(sols[0], s.sol);
            if (n === 5) assert.equal(s.given.filter(Boolean).length, 0, 'les petites grilles sans chiffre donné');
        }
        assert.deepEqual(K.create(7, 'moyen', L.rng('a')).sol, K.create(7, 'moyen', L.rng('a')).sol, 'même graine, même grille');
        assert.deepEqual(K.combos(2, 4), [[1, 3]]); assert.equal(K.combos(3, 6).length, 1);
    });
    await t('poser, notes effacées, doublons, cases fausses, conseil jusqu’à la fin', () => {
        const s = K.create(5, 'facile', L.rng('p')), {runs, of} = K.runs(s.N, s.white, s.down, s.right), i = s.white.findIndex((w, k) => w && !s.v[k]);
        const j = runs[of[i][0]].cells.find(x => x !== i), wrongV = s.sol[i] === 9 ? 8 : s.sol[i] + 1;
        K.note(s, j, s.sol[i]); assert.ok(s.notes[j] & (1 << s.sol[i]));
        K.set(s, i, s.sol[i]); assert.equal(s.notes[j] & (1 << s.sol[i]), 0, 'la note voisine s’efface');
        K.set(s, i, s.sol[i]); assert.equal(s.v[i], 0, 'le même chiffre efface');
        K.set(s, i, wrongV); assert.deepEqual(K.wrong(s), [i]);
        K.set(s, j, wrongV); assert.ok(K.conflicts(s).includes(i) && K.conflicts(s).includes(j), 'doublon dans la suite');
        let k = 0; while (!K.won(s) && k++ < 100) { const h = K.hint(s); s.v[h.i] = 0; K.set(s, h.i, h.v); }
        assert.ok(K.won(s)); assert.deepEqual(K.wrong(s), []); assert.deepEqual(K.conflicts(s), []);
    });

    console.log('🌉 Les ponts entre les îles (moteur)');
    const PN = C.ponts;
    /** compter les solutions (jusqu'à 2) : 0, 1 ou 2 ponts par paire, sommes, pas de croisement, tout relié */
    const pnCount = s => {
        const E = s.edges.length, b = Array(E).fill(0), sum = s.isl.map(() => 0); let found = 0;
        const lastOf = s.isl.map((_, a) => Math.max(...s.edges.map(([x, y], e) => (x === a || y === a ? e : -1))));
        const go = e => {
            if (found > 1) return;
            if (e === E) { if (sum.every((v, a) => v === s.isl[a].n) && PN.linked(s, b)) found++; return; }
            const [x, y] = s.edges[e];
            for (let v = 0; v <= 2; v++) {
                if (v && s.cross[e].some(f => f < e && b[f])) break;
                if (sum[x] + v > s.isl[x].n || sum[y] + v > s.isl[y].n) break;
                b[e] = v; sum[x] += v; sum[y] += v;
                if ((lastOf[x] !== e || sum[x] === s.isl[x].n) && (lastOf[y] !== e || sum[y] === s.isl[y].n)) go(e + 1);
                sum[x] -= v; sum[y] -= v; b[e] = 0;
            }
        };
        go(0); return found;
    };
    await t('toutes les tailles et tous les niveaux : îles écartées, ponts droits sans croisement, tout relié, une seule solution', () => {
        for (const n of PN.SIZES) for (const lv of LV) for (let k = 0; k < 3; k++) {
            const t0 = Date.now(), s = PN.create(n, lv, L.rng(`pn${n}${lv}${k}`)); assert.ok(Date.now() - t0 < 4000);
            assert.ok(s.isl.length >= 5); assert.ok(s.isl.every(p => p.n >= 1 && p.n <= 8));
            const won = {...s, b: s.sol.slice()}; assert.ok(PN.won(won), 'la solution gagne');
            s.sol.forEach((v, e) => { if (v) assert.ok(!s.cross[e].some(f => s.sol[f]), 'pas de croisement'); });
            if (n <= 9) assert.equal(pnCount(s), 1, `${n} ${lv} ${k} : une seule solution (compteur du test)`);
            assert.equal(PN.solve(s).length, 1);
        }
    });
    await t('poser 1, 2 puis 0 pont ; refus de croiser ; ✓ ponts en trop ; conseil jusqu’à la fin', () => {
        const s = PN.create(9, 'moyen', L.rng('jeu'));
        const e = s.edges.findIndex((_, k) => s.cross[k].length), f = s.cross[e][0];
        assert.ok(PN.cycle(s, e)); assert.equal(s.b[e], 1); assert.equal(PN.cycle(s, f), false, 'croise un pont posé'); assert.equal(s.b[f], 0);
        PN.cycle(s, e); assert.equal(s.b[e], 2); PN.cycle(s, e); assert.equal(s.b[e], 0); PN.cycle(s, e, true); assert.equal(s.b[e], 2, 'clic droit : dans l’autre sens');
        s.b.fill(0); const z = s.sol.findIndex(v => v === 0 || v === 1); s.b[z] = 2; assert.deepEqual(PN.wrong(s), [z]);
        let h = PN.hint(s); assert.equal(h.e, z); assert.equal(h.wrong, true);
        let k = 0; while (!PN.won(s) && k++ < 200) { h = PN.hint(s); s.b[h.e] = h.v; }
        assert.ok(PN.won(s)); assert.ok(PN.linked(s));
    });

    console.log('🔲 Grille binaire (moteur)');
    const BN = C.binaire;
    /** les solutions (jusqu'à 2), ligne par ligne parmi toutes les lignes permises */
    const rowsOf = n => { const out = []; for (let m = 0; m < 2 ** n; m++) { const r = Array.from({length: n}, (_, k) => (m >> k) & 1); if (r.filter(Boolean).length * 2 !== n) continue; if (r.some((v, k) => k > 1 && v === r[k - 1] && v === r[k - 2])) continue; out.push(r); } return out; };
    const bnCount = s => {
        const n = s.n, rows = rowsOf(n), pick = []; let found = 0;
        const colsOk = full => { for (let c = 0; c < n; c++) { const col = pick.map(r => r[c]); const ones = col.filter(Boolean).length; if (ones * 2 > n || (pick.length - ones) * 2 > n) return false; if (col.some((v, k) => k > 1 && v === col[k - 1] && v === col[k - 2])) return false; } if (full) { const cs = Array.from({length: n}, (_, c) => pick.map(r => r[c]).join('')); if (new Set(cs).size !== n) return false; } return true; };
        const go = r => {
            if (found > 1) return; if (r === n) { found++; return; }
            for (const row of rows) {
                if (row.some((v, c) => s.v[r * n + c] >= 0 && s.v[r * n + c] !== v) || pick.some(p => p.join('') === row.join(''))) continue;
                pick.push(row); if (colsOk(r === n - 1)) go(r + 1); pick.pop();
            }
        };
        go(0); return found;
    };
    const bnValid = (n, g) => { const L2 = []; for (let r = 0; r < n; r++) L2.push(g.slice(r * n, r * n + n)); for (let c = 0; c < n; c++) L2.push(Array.from({length: n}, (_, r) => g[r * n + c])); return L2.every(l => l.filter(Boolean).length * 2 === n && !l.some((v, k) => k > 1 && v === l[k - 1] && v === l[k - 2])) && new Set(L2.slice(0, n).map(l => l.join(''))).size === n && new Set(L2.slice(n).map(l => l.join(''))).size === n; };
    await t('6 à 12, tous les niveaux : solution juste, une seule solution, facile et moyen sans deviner, moins de cases données aux niveaux durs', () => {
        for (const n of BN.SIZES) {
            const given = {};
            for (const lv of LV) {
                const t0 = Date.now(), s = BN.create(n, lv, L.rng(`bn${n}${lv}`)); assert.ok(Date.now() - t0 < 4000, `${n} ${lv} rapide`);
                assert.ok(bnValid(n, s.sol), `${n} ${lv} : solution juste`);
                s.v.forEach((v, i) => { if (v >= 0) assert.equal(v, s.sol[i]); });
                if (n <= 8) assert.equal(bnCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`); else assert.equal(BN.solve(n, s.v).length, 1);
                if (lv !== 'difficile') assert.ok(BN.logic(n, s.v), `${n} ${lv} : se résout sans deviner`);
                given[lv] = s.given.filter(Boolean).length;
            }
            assert.ok(given.facile >= given.moyen && given.moyen >= given.difficile, `${n} : ${JSON.stringify(given)}`);
        }
    });
    await t('cliquer (vide → 0 → 1 → vide), règles enfreintes en rouge, cases fausses, conseil jusqu’à la fin', () => {
        const s = BN.create(6, 'facile', L.rng('c')), i = s.v.indexOf(-1);
        BN.cycle(s, i); assert.equal(s.v[i], 0); BN.cycle(s, i); assert.equal(s.v[i], 1); BN.cycle(s, i); assert.equal(s.v[i], -1); BN.cycle(s, i, true); assert.equal(s.v[i], 1);
        assert.equal(BN.cycle(s, s.given.indexOf(1)), false, 'une case donnée ne change pas');
        const t3 = {n: 6, v: [0, 0, 0, -1, -1, -1, ...Array(30).fill(-1)], sol: Array(36).fill(0), given: Array(36).fill(0)}; assert.deepEqual(BN.conflicts(t3).sort(), [0, 1, 2]);
        s.v[i] = 1 - s.sol[i]; assert.deepEqual(BN.wrong(s), [i]); assert.equal(BN.hint(s).wrong, true);
        let k = 0; while (!BN.won(s) && k++ < 60) { const h = BN.hint(s); s.v[h.i] = h.v; }
        assert.ok(BN.won(s)); assert.deepEqual(BN.conflicts(s), []);
    });

    console.log('≶ Plus grand, plus petit (moteur)');
    const SG = C.signes;
    const sgCount = s => {
        const n = s.n, v = s.given.map((g, i) => (g ? s.sol[i] : 0)), pairs = SG.pairs(s); let found = 0;
        const okAt = i => { const r = Math.floor(i / n), c = i % n; for (let k = 0; k < n; k++) { if (k !== c && v[r * n + k] === v[i]) return false; if (k !== r && v[k * n + c] === v[i]) return false; } return pairs.every(([a, b]) => !v[a] || !v[b] || v[a] < v[b]); };
        const go = i => { if (found > 1) return; if (i === n * n) { found++; return; } if (s.given[i]) { go(i + 1); return; } for (let d = 1; d <= n; d++) { v[i] = d; if (okAt(i)) go(i + 1); } v[i] = 0; };
        go(0); return found;
    };
    await t('4 × 4 à 7 × 7, tous les niveaux : grille latine, signes justes, une seule solution, moins d’aides aux niveaux durs', () => {
        for (const n of SG.SIZES) {
            const aid = {};
            for (const lv of LV) {
                const t0 = Date.now(), s = SG.create(n, lv, L.rng(`sg${n}${lv}`)); assert.ok(Date.now() - t0 < 4000);
                for (let i = 0; i < n * n; i++) assert.ok(SG.peers(s, i).every(j => s.sol[j] !== s.sol[i]), 'latine');
                SG.pairs(s).forEach(([a, b]) => assert.ok(s.sol[a] < s.sol[b], 'signe juste'));
                if (n <= 5) assert.equal(sgCount(s), 1, `${n} ${lv} : une seule solution (compteur du test)`);
                assert.equal(SG.solve(s, {fixed: s.v}).length, 1);
                aid[lv] = SG.pairs(s).length + s.given.filter(Boolean).length;
            }
            assert.ok(aid.facile >= aid.moyen && aid.moyen >= aid.difficile, `${n} : ${JSON.stringify(aid)}`);
        }
    });
    await t('poser, signe pas respecté en rouge, doublon, notes, conseil jusqu’à la fin', () => {
        const s = SG.create(5, 'moyen', L.rng('j')), [a, b] = SG.pairs(s).find(([x, y]) => !s.given[x] && !s.given[y]);
        SG.set(s, a, 5); SG.set(s, b, 1); assert.ok(SG.conflicts(s).includes(a) && SG.conflicts(s).includes(b), 'a < b pas respecté');
        SG.set(s, a, 0); SG.set(s, b, 0); const i = s.given.indexOf(0), j = SG.peers(s, i).find(x => !s.given[x]);
        SG.note(s, j, 2); SG.set(s, i, 2); assert.equal(s.notes[j] & 4, 0, 'la note voisine s’efface');
        SG.set(s, i, 0);
        let k = 0; while (!SG.won(s) && k++ < 60) { const h = SG.hint(s); s.v[h.i] = 0; SG.set(s, h.i, h.v); }
        assert.ok(SG.won(s)); assert.deepEqual(SG.conflicts(s), []);
    });

    console.log('🚗 Embouteillage (moteur)');
    const BC = C.bouchons;
    /** le plus court chemin, écrit ici : un coup = un véhicule glissé d'autant de cases qu'on veut */
    const bfs = str => {
        const cars = BC.parse(str), key = cs => cs.map(v => `${v.r},${v.c}`).join(';'), seen = new Set([key(cars)]); let front = [cars], depth = 0;
        while (front.length) {
            if (front.some(cs => cs[0].c === 4)) return depth;
            const next = [];
            for (const cs of front) {
                const occ = new Set(); cs.forEach(v => { for (let j = 0; j < v.len; j++) occ.add(`${v.r + (v.h ? 0 : j)},${v.c + (v.h ? j : 0)}`); });
                cs.forEach((v, k) => {
                    for (const dir of [-1, 1]) for (let d = 1; d < 6; d++) {
                        const head = dir < 0 ? (v.h ? [v.r, v.c - d] : [v.r - d, v.c]) : (v.h ? [v.r, v.c + v.len - 1 + d] : [v.r + v.len - 1 + d, v.c]);
                        if (head[0] < 0 || head[0] > 5 || head[1] < 0 || head[1] > 5 || occ.has(head.join(','))) break;
                        const ns = cs.map((w, j) => (j === k ? {...w, r: w.h ? w.r : w.r + dir * d, c: w.h ? w.c + dir * d : w.c} : w)), kk = key(ns);
                        if (!seen.has(kk)) { seen.add(kk); next.push(ns); }
                    }
                });
            }
            front = next; depth++;
        }
        return null;
    };
    await t('36 niveaux (30 au moins), tous résolus ici ; le minimum affiché est le vrai ; difficulté croissante par groupe de 12', () => {
        assert.ok(BC.count >= 30); assert.equal(new Set(BC.LEVELS.map(l => l[0])).size, BC.count, 'tous différents');
        BC.LEVELS.forEach(([str, min], k) => {
            assert.equal(str.length, 36); const cars = BC.parse(str);
            assert.deepEqual([cars[0].id, cars[0].r, cars[0].h, cars[0].len], ['A', 2, true, 2], `niveau ${k + 1} : la voiture rouge`);
            assert.ok(cars.every(v => v.len === 2 || v.len === 3)); assert.ok(!cars.slice(1).some(v => v.h && v.r === 2), 'rien de couché sur la ligne de sortie');
            assert.equal(bfs(str), min, `niveau ${k + 1} : minimum ${min}`);
            const p = BC.solve(cars); assert.equal(p.length, min);
            const s = BC.create(k); p.forEach(([v, d]) => assert.ok(BC.move(s, v, d))); assert.ok(BC.won(s)); assert.equal(s.moves, min);
        });
        const avg = g => BC.LEVELS.slice(g * 12, g * 12 + 12).reduce((a, l) => a + l[1], 0) / 12; assert.ok(avg(0) < avg(1) && avg(1) < avg(2));
        assert.ok(BC.LEVELS[BC.count - 1][1] >= 25, 'le dernier est rusé');
    });
    await t('glisser dans son sens seulement, pas par-dessus un autre ; deux glissements de suite du même véhicule = un coup ; conseil', () => {
        const s = BC.create(0), r0 = BC.range(s.cars, 0);
        const blocked = s.cars.findIndex((v, k) => k && !BC.range(s.cars, k).length);
        if (blocked > 0) assert.equal(BC.move(s, blocked, 1), false);
        const k = s.cars.findIndex((v, j) => BC.range(s.cars, j).filter(d => Math.abs(d) === 1).length && BC.range(s.cars, j).some(d => Math.abs(d) >= 2));
        if (k >= 0) { const d = Math.sign(BC.range(s.cars, k).find(x => Math.abs(x) >= 2)); BC.move(s, k, d); BC.move(s, k, d); assert.equal(s.moves, 1, 'un seul coup'); }
        assert.equal(BC.move(s, 0, 99), false); assert.ok(Array.isArray(r0));
        const h = BC.hint(BC.create(5)); assert.equal(h.left, BC.min(5)); assert.ok(BC.range(BC.create(5).cars, h.k).includes(h.d));
    });

    await t('chaque texte des fichiers des jeux a sa traduction dans les 7 langues', () => {
        const X = require('../scripts/i18n-extract.js'), un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
        const FILES = ['app-jeu-casse-tete3.js', 'app-jeu-casse-tete3b.js'].map(f => path.join(__dirname, '..', 'assets/js', f));
        const extra = ['∑ Kakuro (sommes croisées)', '🌉 Les ponts entre les îles', '🔲 Grille binaire', '≶ Plus grand, plus petit', '🚗 Embouteillage',
            'plus petite que sa voisine de droite', 'plus grande que sa voisine de droite', 'plus petite que celle du dessous', 'plus grande que celle du dessous', 'Camion {id}', 'Voiture {id}', 'se déplace à gauche ou à droite', 'se déplace en haut ou en bas'];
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-casse-tete2-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
for ($i = 0; $i < 10; $i++) $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute(['Ancêtre' . $i, 'LACOMBE', $i % 2 ? 'female' : 'male', 'deceased']);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || '';
    const KEYS = ['kakuro', 'ponts', 'binaire', 'signes', 'bouchons'];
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

        await t('les 5 jeux sont dans « Jeu ▾ » avec les autres', async () => {
            const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value));
            ['goose', 'logimages', 'sudoku', ...KEYS].forEach(k => assert.ok(opts.includes(k), k));
        });
        await t('➕ kakuro : chiffre au pavé et au clavier, combinaisons, ✓, 💡, ↶, grille finie avec record, partie reprise', async () => {
            await setup('kakuro'); await page.click('[data-jf-seg="size"][data-v="5"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g0 = await startGame('kakuro'); watch = true;
            assert.equal(await page.$$eval('.jkk-board .jkk-c', l => l.length), g0.s.white.filter(Boolean).length);
            assert.ok(await page.$$eval('.jkk-board .jkk-rt, .jkk-board .jkk-dn', l => l.length) >= 4, 'les sommes');
            const empty = g0.s.white.map((w, i) => (w && !g0.s.v[i] ? i : -1)).filter(i => i >= 0), i0 = empty[0], bad = g0.s.sol[i0] === 9 ? 8 : g0.s.sol[i0] + 1;
            await page.click(`.jkk-board [data-i="${i0}"]`); assert.match(await page.textContent('.jkk-combos'), /\+/, 'les combinaisons des deux suites');
            await page.click(`[data-jkk-d="${bad}"]`); assert.equal((await game()).s.v[i0], bad);
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Chiffres faux : 1/); await page.waitForSelector('.jkk-c.is-wrong');
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[i0], g0.s.sol[i0], 'le conseil corrige'); assert.equal(g.hintsLeft, 2);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[i0], bad); assert.equal(g.undos, 1);
            await rules(/somme/);
            await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); await page.click(`[data-jf-open="${g.id}"]`); await page.waitForSelector('.jkk-board');
            assert.equal((await game()).s.v[i0], bad, 'partie reprise');
            await fresh('kakuro'); await page.click('[data-jf-seg="size"][data-v="5"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g1 = await startGame('kakuro');
            for (const i of g1.s.white.map((w, k) => (w && !g1.s.v[k] ? k : -1)).filter(k => k >= 0)) { await page.click(`.jkk-board [data-i="${i}"]`); await page.keyboard.press(String(g1.s.sol[i])); }
            assert.equal((await game()).finished, true); assert.match(await page.textContent('.goose-status'), /sommes sont justes/);
            assert.equal((await rec('kakuro', '5-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'kakuro.png'), fullPage: true});
            await fresh('kakuro'); await page.click('[data-jf-seg="size"][data-v="9"]'); const g9 = await startGame('kakuro'); assert.equal(g9.s.N, 10);
            watch = false;
        });
        await t('🌉 ponts : une île puis une voisine (1, 2, 0), glisser, refus de croiser, ✓, 💡, ↶, toutes reliées', async () => {
            await fresh('ponts'); await page.click('[data-jf-seg="size"][data-v="7"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g0 = await startGame('ponts'); watch = true;
            assert.equal(await page.$$eval('.jpn-board .jpn-i', l => l.length), g0.s.isl.length);
            const [a, b] = g0.s.edges[0];
            await page.click(`.jpn-board [data-a="${a}"]`); await page.click(`.jpn-board [data-a="${b}"]`); let g = await game(); assert.equal(g.s.b[0], 1);
            await page.click(`.jpn-board [data-a="${a}"]`); await page.click(`.jpn-board [data-a="${b}"]`); assert.equal((await game()).s.b[0], 2);
            await page.click('[data-jp-undo]'); assert.equal((await game()).s.b[0], 1);
            // glisser d'une île à l'autre
            const ba = await (await page.$(`.jpn-board [data-a="${a}"]`)).boundingBox(), bb = await (await page.$(`.jpn-board [data-a="${b}"]`)).boundingBox();
            await page.mouse.move(ba.x + ba.width / 2, ba.y + ba.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, {steps: 5}); await page.mouse.up();
            assert.equal((await game()).s.b[0], 2, 'glisser : un pont de plus');
            await page.click('[data-jct-check]'); await page.waitForSelector('[data-jct-msg]');
            // 💡 pose OU corrige un pont (celui du haut est peut-être en trop, selon la grille) : un seul change, et il devient juste
            const av = (await game()).s; await page.click('[data-jp-hint]'); g = await game(); assert.equal(g.hintsLeft, 2);
            const chg = g.s.b.map((v, e) => (v !== av.b[e] ? e : -1)).filter(e => e >= 0); assert.equal(chg.length, 1, '💡 : un seul pont change'); assert.equal(g.s.b[chg[0]], g.s.sol[chg[0]], '💡 : il devient juste');
            await rules(/croise jamais/);
            // une partie neuve gagnée, île par île
            await fresh('ponts'); await page.click('[data-jf-seg="size"][data-v="7"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g1 = await startGame('ponts');
            const ce = g1.s.edges.findIndex((_, e) => g1.s.cross[e].length && !g1.s.sol[e]);
            if (ce >= 0) {
                const f = g1.s.cross[ce][0]; await page.click(`.jpn-board [data-a="${g1.s.edges[f][0]}"]`); await page.click(`.jpn-board [data-a="${g1.s.edges[f][1]}"]`);
                await page.click(`.jpn-board [data-a="${g1.s.edges[ce][0]}"]`); await page.click(`.jpn-board [data-a="${g1.s.edges[ce][1]}"]`);
                assert.match(await page.textContent('.jp-panel'), /croiser/); assert.equal((await game()).s.b[ce], 0, 'pas de croisement');
                await page.click('[data-jp-undo]'); await fresh('ponts'); await page.click('[data-jf-seg="size"][data-v="7"]'); await page.click('[data-jf-seg="level"][data-v="facile"]');
                Object.assign(g1, await startGame('ponts'));
            }
            for (const [e, v] of g1.s.sol.entries()) for (let k = 0; k < v; k++) { await page.click(`.jpn-board [data-a="${g1.s.edges[e][0]}"]`); await page.click(`.jpn-board [data-a="${g1.s.edges[e][1]}"]`); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Toutes les îles sont reliées/);
            assert.equal((await rec('ponts', '7-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'ponts.png'), fullPage: true});
            watch = false;
        });
        await t('🔲 grille binaire : clic (0, 1, vide), clic droit, clavier, règle enfreinte en rouge, ✓, 💡, ↶, grille finie', async () => {
            await fresh('binaire'); await page.click('[data-jf-seg="size"][data-v="6"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g0 = await startGame('binaire'); watch = true;
            assert.equal(await page.$$eval('.jbn-board .jbn-c', l => l.length), 36);
            const e = g0.s.v.indexOf(-1);
            await page.click(`.jbn-board [data-i="${e}"]`); assert.equal((await game()).s.v[e], 0);
            await page.click(`.jbn-board [data-i="${e}"]`, {button: 'right'}); assert.equal((await game()).s.v[e], -1, 'clic droit : en arrière');
            await page.keyboard.press(String(1 - g0.s.sol[e])); assert.equal((await game()).s.v[e], 1 - g0.s.sol[e], 'au clavier');
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Cases fausses : 1/);
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[e], g0.s.sol[e]);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[e], 1 - g0.s.sol[e]); assert.equal(g.undos, 1);
            await rules(/trois pareils/);
            await fresh('binaire'); await page.click('[data-jf-seg="size"][data-v="6"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g1 = await startGame('binaire');
            for (let i = 0; i < 36; i++) if (g1.s.v[i] < 0) { await page.click(`.jbn-board [data-i="${i}"]`); if (g1.s.sol[i] === 1) await page.click(`.jbn-board [data-i="${i}"]`); }
            g = await game(); assert.equal(g.finished, true); assert.match(await page.textContent('.goose-status'), /Grille remplie/);
            assert.equal((await rec('binaire', '6-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'binaire.png'), fullPage: true});
            watch = false;
        });
        await t('≶ plus grand, plus petit : signes affichés, chiffre, notes, signe pas respecté en rouge, ✓, 💡, ↶, grille finie', async () => {
            await fresh('signes'); await page.click('[data-jf-seg="size"][data-v="4"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g0 = await startGame('signes'); watch = true;
            assert.equal(await page.$$eval('.jsigne-board .jsigne-c', l => l.length), 16);
            const signs = await page.$$eval('.jsigne-board .jsigne-s', l => l.map(x => x.textContent).join('')); assert.match(signs, /[<>∧∨]/);
            const [a] = await J(s => window.LCNDA_CASSE_TETE2.signes.pairs(s).find(([x, y]) => !s.given[x] && !s.given[y]) || [s.given.indexOf(0)], g0.s);
            const bad = g0.s.sol[a] === 4 ? 3 : 4;
            await page.click(`.jsigne-board [data-i="${a}"]`); await page.click(`[data-jsg-d="${bad}"]`); assert.equal((await game()).s.v[a], bad);
            await page.click('[data-jct-check]'); assert.match(await page.textContent('[data-jct-msg]'), /Chiffres faux : 1/);
            await page.click('[data-jsg-notes]'); const b2 = g0.s.given.findIndex((v, i) => !v && i !== a); await page.click(`.jsigne-board [data-i="${b2}"]`); await page.keyboard.press('1'); await page.keyboard.press('3');
            assert.equal((await game()).s.notes[b2], 10, 'deux notes'); await page.keyboard.press('n');
            await page.click('[data-jp-hint]'); let g = await game(); assert.equal(g.s.v[a], g0.s.sol[a], 'le conseil corrige');
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.v[a], bad);
            await rules(/une seule fois/);
            await fresh('signes'); await page.click('[data-jf-seg="size"][data-v="4"]'); await page.click('[data-jf-seg="level"][data-v="facile"]'); const g1 = await startGame('signes');
            for (let i = 0; i < 16; i++) if (!g1.s.given[i]) { await page.click(`.jsigne-board [data-i="${i}"]`); await page.keyboard.press(String(g1.s.sol[i])); }
            g = await game(); assert.equal(g.finished, true); assert.equal((await rec('signes', '4-facile')).w, 1);
            if (shots) await page.screenshot({path: path.join(shots, 'signes.png'), fullPage: true});
            watch = false;
        });
        await t('🚗 embouteillage : glisser, flèches, un seul coup par véhicule, 💡, ↶, sortie au minimum (parfait), niveau suivant', async () => {
            await fresh('bouchons'); const g0 = await startGame('bouchons'); watch = true;
            assert.equal(g0.s.lv, 0); assert.equal(await page.$$eval('.jbc-board .jbc-car', l => l.length), g0.s.cars.length);
            assert.match(await page.textContent('.jp-panel'), /minimum : 3/); assert.equal(await page.$$eval('.jbc-lvls [data-jbc-lv]', l => l.length), 36);
            // le solveur du jeu donne le chemin ; on joue le 1er coup en glissant, les autres au clavier
            const pathL = await J(() => window.LCNDA_CASSE_TETE2.bouchons.solve(window.LCNDA_CASSE_TETE2.bouchons.create(0).cars));
            await page.click('[data-jp-hint]'); await page.waitForSelector('.jbc-car.is-hint'); await page.waitForSelector('.jbc-ghost');
            const [k0, d0] = pathL[0], car = await page.$(`.jbc-board [data-k="${k0}"]`), bx = await car.boundingBox(), cell = await J(() => parseFloat(getComputedStyle(document.querySelector('.jbc-board')).getPropertyValue('--cell')));
            const h0 = g0.s.cars[k0].h, dx = h0 ? d0 * cell : 0, dy = h0 ? 0 : d0 * cell;
            await page.mouse.move(bx.x + 10, bx.y + 10); await page.mouse.down(); await page.mouse.move(bx.x + 10 + dx, bx.y + 10 + dy, {steps: 8}); await page.mouse.up();
            let g = await game(); assert.equal(g.s.moves, 1, 'glisser = un coup'); assert.deepEqual([g.s.cars[k0].r, g.s.cars[k0].c], [g0.s.cars[k0].r + (h0 ? 0 : d0), g0.s.cars[k0].c + (h0 ? d0 : 0)]);
            await page.click('[data-jp-undo]'); g = await game(); assert.equal(g.s.moves, 0);
            const key = (h, d) => (h ? (d > 0 ? 'ArrowRight' : 'ArrowLeft') : (d > 0 ? 'ArrowDown' : 'ArrowUp'));
            for (const [k, d] of pathL) { await page.focus(`.jbc-board [data-k="${k}"]`); for (let j = 0; j < Math.abs(d); j++) await page.keyboard.press(key(g0.s.cars[k].h, d)); }
            g = await game(); assert.equal(g.finished, true); assert.equal(g.s.moves, 3, 'les glissements d’une case d’un même véhicule comptent pour un coup');
            assert.match(await page.textContent('.jp-panel'), /parfait/); assert.equal((await rec('bouchons', 'n0')).best.v, 3);
            if (shots) await page.screenshot({path: path.join(shots, 'bouchons.png'), fullPage: true});
            await page.click('[data-jbc-next]'); g = await game(); assert.equal(g.s.lv, 1); assert.equal(g.finished, false); assert.equal(g.s.moves, 0);
            await page.waitForSelector('.jbc-lvls [data-jbc-lv="0"].is-done');
            await rules(/voiture rouge/);
            await page.click('[data-jbc-lv="35"]'); assert.equal((await game()).s.lv, 35); assert.match(await page.textContent('.jp-panel'), /minimum : 29/);
            watch = false;
        });
        await t('aucun POST pendant les parties', () => assert.deepEqual(posts, []));
        await t('consultation (kiosque) : on joue sans rien envoyer', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            const sent = [], onReq = q => { if (!/^(GET|HEAD)$/.test(q.method()) && !/action=save_settings/.test(q.url())) sent.push(q.url()); };
            page.on('request', onReq);
            await fresh('binaire'); await startGame('binaire'); await page.click('.jbn-board [data-i="0"]');
            await fresh('bouchons'); await startGame('bouchons'); await page.click('[data-jp-hint]');
            page.off('request', onReq); assert.deepEqual(sent, []);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('390 px, clair et sombre : préparation et parties sans débordement de la page', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const theme of ['', 'dark']) {
                await page.evaluate(th => { if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme; }, theme);
                for (const k of KEYS) {
                    await fresh(k); await page.waitForTimeout(100);
                    if (theme && k === 'kakuro') await page.click('[data-jf-seg="size"][data-v="9"]');
                    if (theme && k === 'ponts') await page.click('[data-jf-seg="size"][data-v="11"]');
                    if (theme && k === 'binaire') await page.click('[data-jf-seg="size"][data-v="12"]');
                    if (theme && k === 'signes') await page.click('[data-jf-seg="size"][data-v="7"]');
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
            assert.ok(opts.includes('∑ Kakuro (cross sums)') && opts.includes('🌉 Bridges between the islands') && opts.includes('🚗 Traffic jam'), opts.join(' | '));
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
