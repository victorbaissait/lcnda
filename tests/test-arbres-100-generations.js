'use strict';
/**
 * 🌳 Arbres jusqu'à 100 générations (api.php?action=tree, côté serveur) :
 *     node tests/test-arbres-100-generations.js
 * Un vrai « php -S » sur une base temporaire (tests/fixtures/arbres-100-seed.php : une lignée MAZAUD de 100 générations,
 * un implexe, une branche large DURAND / VALOMBRE, des sources de toutes sortes) :
 *  - depth=100 en ascendance et en descendance, sans paramètre nouveau (la réponse d'avant), puis light, extra, ns, repeats ;
 *  - la bonne profondeur, aucune erreur PHP, moins de quelques secondes ;
 *  - l'implexe en case de renvoi {repeat_of} ; les marques « sans source » selon les critères ;
 *  - max_nodes : l'arbre coupé (truncated) ; une base de 67 000 personnes (plus que les ~32 000 paramètres de SQLite).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
if (!phpPath) { console.log('… pas de PHP : essai sauté'); process.exit(0); }
const php = (args, env) => spawnSync(phpPath, [...phpRuntimeArgs(phpPath), ...args], { cwd: appRoot, encoding: 'utf8', env, maxBuffer: 64 << 20 });
const envFor = d => ({ ...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '2' });
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

let failed = 0;
const check = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n   ' + (e && e.stack || e)); } };

const seed = (dir, big) => {
    const r = php([path.join(appRoot, 'tests/fixtures/arbres-100-seed.php'), ...(big ? ['big'] : [])], envFor(dir));
    const m = /^ok (\{.+\})$/m.exec(r.stdout || '');
    if (!m) { throw new Error('seed : ' + r.stdout + r.stderr); }
    return JSON.parse(m[1]);
};
/** chaque case de l'arbre, avec sa profondeur et sa case parente */
const walk = (node, fn, d = 0, parent = null) => { if (!node) return; fn(node, d, parent); for (const c of node.children || []) walk(c, fn, d + 1, node); };
const stats = tree => { let max = 0, n = 0; const byId = new Map(); walk(tree, (nd, d) => { n++; max = Math.max(max, d); const id = Number(nd.person.id); if (!byId.has(id)) byId.set(id, []); byId.get(id).push(nd); }); return { max, n, byId }; };
const LIGHT_KEYS = new Set(['id', 'first_name', 'middle_name', 'last_name', 'prefix', 'suffix', 'nickname', 'gender', 'living_status', 'is_private', 'occupation', 'surname_group', 'portrait', 'birth_date', 'birth_year', 'death_date', 'death_year', 'birth_place', 'death_place', 'pets', 'succ_out',
    'kids', 'src', 'age', 'age_living', 'labels', 'custom', 'branch', 'nosource']);

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-arbres100-'));
    let proc = null, errLog = '';
    try {
        let ids = seed(tmp, false);
        const { F, M } = ids;
        const port = await freePort();
        const base = `http://127.0.0.1:${port}/`;
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: ['ignore', 'ignore', 'pipe'] });
        proc.stderr.on('data', b => { errLog += b; });
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const tree = async (q, limitMs = 3000) => {
            const t0 = Date.now();
            const res = await fetch(base + 'api.php?action=tree&' + q);
            const text = await res.text();
            const ms = Date.now() - t0;
            assert.equal(res.status, 200, q + ' → ' + res.status + ' ' + text.slice(0, 300));
            assert.doesNotMatch(text.slice(0, 400), /<b>(Warning|Fatal error|Notice|Deprecated)<\/b>|PHP (Warning|Fatal|Notice)/, 'erreur PHP : ' + text.slice(0, 400));
            const data = JSON.parse(text);
            assert.ok(ms < limitMs, `${q} : ${ms} ms (au plus ${limitMs})`);
            return data;
        };
        const total = 1 + 200 + ids.wide;

        await check('ascendance, 100 générations, sans paramètre nouveau : la réponse d’avant (fiches complètes, implexe sauté)', async () => {
            const d = await tree(`id=${F[0]}&mode=ancestors&depth=100`);
            assert.equal(d.mode, 'ancestors'); assert.equal(d.depth, 100);
            const s = stats(d.tree);
            assert.equal(s.max, 100, 'profondeur'); assert.equal(d.nodeCount, total); assert.equal(s.n, total);
            assert.equal(d.truncated, false); assert.equal(d.totalCount, total);
            assert.ok('is_bookmarked' in d.tree.person && 'marr_year' in d.tree.person && 'bapt_date' in d.tree.person, 'fiche complète');
            assert.equal(s.byId.get(F[5]).length, 1, 'F5 une seule fois'); walk(d.tree, nd => assert.ok(!('repeat_of' in nd)));
            assert.equal(s.byId.get(F[100])[0].has_more, false);
            const d2 = await tree(`id=${F[0]}&mode=ancestors&depth=150`); assert.equal(d2.depth, 100, 'au plus 100');
            const d3 = await tree(`id=${F[0]}&mode=ancestors&depth=20`); assert.equal(stats(d3.tree).max, 20); assert.equal(stats(d3.tree).byId.get(F[20])[0].has_more, true);
        });

        await check('descendance, 100 générations : jusqu’à la racine, conjoints posés', async () => {
            const d = await tree(`id=${F[100]}&mode=descendants&depth=100`);
            const s = stats(d.tree);
            assert.equal(s.max, 100); assert.equal(s.byId.get(F[0])[0].has_more, true, 'les enfants de la racine sont au-delà');
            assert.equal(s.byId.get(F[3]).length, 1);
            const f4 = s.byId.get(F[4])[0]; assert.ok(f4.partners.some(p => Number(p.id) === M[4]), 'conjointe de F4');
        });

        await check('repeats=1 : l’implexe en cases de renvoi (repeat_of, sans sous-arbre)', async () => {
            const d = await tree(`id=${F[0]}&mode=ancestors&depth=100&repeats=1`);
            const s = stats(d.tree);
            // en largeur : F5 et M5 (parents de M3, profondeur 4) gardent leur sous-arbre sous M3, la place la plus proche de la
            // racine ; sous F4 (profondeur 5) ce sont des renvois ; la lignée remonte donc à F100 en 99 cases
            assert.equal(s.max, 99); assert.equal(d.repeatCount, 2); assert.equal(d.nodes, total + 2); assert.equal(d.nodeCount, total);
            const reps = []; walk(d.tree, (nd, dd, parent) => { if (nd.repeat_of) reps.push([nd, parent, dd]); });
            assert.deepEqual(reps.map(([nd]) => nd.repeat_of).sort((a, b) => a - b), [F[5], M[5]].sort((a, b) => a - b));
            for (const [nd, parent, dd] of reps) { assert.equal(Number(parent.person.id), F[4], 'sous F4'); assert.deepEqual(nd.children, []); assert.equal(nd.has_more, false); assert.equal(Number(nd.person.id), nd.repeat_of); assert.equal(dd, 5); }
            assert.equal(s.byId.get(F[5]).filter(n => !n.repeat_of).length, 1, 'F5 en entier une seule fois');
            assert.ok(s.byId.get(F[5]).find(n => !n.repeat_of).children.length === 2);
            const dd = await tree(`id=${F[100]}&mode=descendants&depth=100&repeats=1`);
            const r2 = []; walk(dd.tree, (nd, x, parent) => { if (nd.repeat_of) r2.push([nd.repeat_of, Number(parent.person.id)]); });
            // F2 est l'enfant de F3 (profondeur 97) et de M3 (fille de F5, profondeur 96) : en entier sous M3, renvoi sous F3
            assert.deepEqual(r2, [[F[2], F[3]]], 'descendance : F2 renvoyé sous F3');
        });

        await check('light=1 : seulement les champs des arbres', async () => {
            const d = await tree(`id=${F[0]}&mode=ancestors&depth=100&light=1&places=1`);
            assert.equal(d.light, true); assert.equal(stats(d.tree).max, 100);
            walk(d.tree, nd => { for (const k of Object.keys(nd.person)) assert.ok(LIGHT_KEYS.has(k), 'champ en trop : ' + k); });
            const p = d.tree.person; assert.equal(p.first_name, 'Paul'); assert.equal(p.living_status, 'living'); assert.equal(Number(p.birth_year), 1990); assert.equal(p.occupation, 'laboureur');
            assert.ok('portrait' in p && 'death_year' in p && 'gender' in p);
            const full = JSON.stringify((await tree(`id=${F[0]}&mode=ancestors&depth=100`)).tree).length;
            assert.ok(JSON.stringify(d.tree).length < full * 0.7, 'plus léger');
        });

        await check('extra=kids,src,age,labels,custom,branch', async () => {
            const d = await tree(`id=${F[0]}&mode=ancestors&depth=100&light=1&repeats=1&extra=kids,src,age,labels,custom,branch,bidon`);
            assert.deepEqual(d.extra, ['kids', 'src', 'age', 'labels', 'custom', 'branch']);
            const s = stats(d.tree); const P = id => s.byId.get(id)[0].person;
            assert.equal(P(F[0]).kids, 2); assert.equal(P(F[5]).kids, 2); assert.equal(P(F[100]).kids, 1); assert.equal(P(M[1]).kids, 1);
            assert.equal(P(F[1]).src, 1); assert.equal(P(F[2]).src, 1); assert.equal(P(F[3]).src, 1, 'mariage'); assert.equal(P(F[4]).src, 0);
            assert.equal(P(F[2]).age, 69); assert.equal(P(F[2]).age_living, false);
            const now = new Date(); const cur = now.getFullYear() - 1990 - ((now.getMonth() + 1 < 5) ? 1 : 0);
            assert.equal(P(F[0]).age, cur); assert.equal(P(F[0]).age_living, true);
            assert.equal(P(F[80]).age, null, 'sans date');
            assert.deepEqual(P(M[1]).labels.map(l => l.name), ['Branche VALOMBRE']); assert.deepEqual(P(F[1]).labels, []);
            if (ids.block) { assert.deepEqual(P(F[1]).custom, [{ id: ids.block, name: 'Service militaire', icon: '🎖', n: 2 }]); }
            assert.equal(P(F[0]).branch, null); assert.equal(P(F[1]).branch, 'paternal'); assert.equal(P(F[100]).branch, 'paternal'); assert.equal(P(M[1]).branch, 'maternal');
            let maternal = 0; walk(d.tree, nd => { if (/^(Pierre|Anne)\d/.test(nd.person.first_name)) { assert.equal(nd.person.branch, 'maternal'); maternal++; } });
            assert.equal(maternal, ids.wide);
        });

        await check('ns=1 : person.nosource selon les critères (défaut : ceux de la Carte, fiche + événements)', async () => {
            const flags = async crit => { const d = await tree(`id=${F[0]}&mode=ancestors&depth=100&light=1&ns=1${crit === null ? '' : '&ns_crit=' + crit}`); const s = stats(d.tree); const out = {}; walk(d.tree, nd => assert.equal(typeof nd.person.nosource, 'boolean')); for (const [k, id] of Object.entries({ R: F[0], F1: F[1], F2: F[2], F3: F[3], F4: F[4], F5: F[5], F6: F[6], F7: F[7], M1: M[1] })) out[k] = s.byId.get(id)[0].person.nosource; return [out, d.ns_crit]; };
            let [f, c] = await flags(null);
            assert.deepEqual(c, ['fiche', 'event']);
            assert.deepEqual(f, { R: true, F1: false, F2: false, F3: true, F4: true, F5: true, F6: false, F7: false, M1: true });
            [f] = await flags('marriage'); assert.equal(f.F3, false); assert.equal(f.F1, true); assert.equal(f.F2, true);
            [f] = await flags('media'); assert.equal(f.F4, false); assert.equal(f.F1, true);
            [f] = await flags('census'); assert.equal(f.F5, false); assert.equal(f.F4, true);
            [f] = await flags('fiche,event,marriage,media,census'); assert.deepEqual(f, { R: true, F1: false, F2: false, F3: false, F4: false, F5: false, F6: false, F7: false, M1: true });
            [f] = await flags('fiche,event,need_birth'); assert.equal(f.F6, true, 'naissance sans source'); assert.equal(f.F1, true); assert.equal(f.F2, false); assert.equal(f.F7, false);
            [f] = await flags('fiche,event,need_birth_death'); assert.equal(f.F7, true, 'décès sans source'); assert.equal(f.F2, true);
            [f, c] = await flags('need_birth,skip_living'); assert.deepEqual(c, ['fiche', 'event', 'need_birth', 'skip_living']); assert.equal(f.R, false, 'vivant jamais marqué');
        });

        await check('max_nodes : l’arbre coupé (truncated, has_more), avec le total', async () => {
            for (const extra of ['', '&repeats=1']) {
                const d = await tree(`id=${F[0]}&mode=ancestors&depth=100&max_nodes=100${extra}`);
                assert.equal(d.truncated, true); assert.equal(d.totalCount, total); assert.equal(d.maxNodes, 100);
                const s = stats(d.tree); assert.ok(s.n <= 100 && s.n >= 90, 'cases : ' + s.n); assert.equal(s.n, d.nodes);
                let more = 0; walk(d.tree, nd => { if (nd.has_more) more++; }); assert.ok(more > 0);
            }
        });

        await check('une base de 67 000 personnes : par paquets (plus de 32 000 fiches lues), rapide', async () => {
            proc.kill(); proc = null;
            ids = seed(tmp, true);
            const port2 = await freePort();
            const base2 = `http://127.0.0.1:${port2}/`;
            proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port2}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env: envFor(tmp), stdio: ['ignore', 'ignore', 'pipe'] });
            proc.stderr.on('data', b => { errLog += b; });
            for (let i = 0; i < 100; i++) { try { await fetch(base2 + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
            const get = async (q, limitMs) => { const t0 = Date.now(); const r = await fetch(base2 + 'api.php?action=tree&' + q); const text = await r.text(); assert.equal(r.status, 200, text.slice(0, 300)); const ms = Date.now() - t0; assert.ok(ms < limitMs, `${q} : ${ms} ms`); return JSON.parse(text); };
            const all = 1 + 200 + ids.wide;
            let d = await get(`id=${ids.F[0]}&mode=ancestors&depth=100&light=1&repeats=1`, 8000);
            assert.equal(d.truncated, true); assert.equal(d.totalCount, all); assert.equal(d.nodes, 20000, 'défaut : 20 000 cases');
            d = await get(`id=${ids.F[0]}&mode=ancestors&depth=100&light=1&repeats=1&max_nodes=50000&extra=kids,src,age,labels,custom,branch&ns=1`, 15000);
            assert.equal(d.nodes, 50000); assert.equal(d.truncated, true);
            d = await get(`id=${ids.F[0]}&mode=ancestors&depth=100&max_nodes=40000`, 20000);
            assert.equal(d.nodeCount, 40000); assert.equal(d.truncated, true); const sx = stats(d.tree); assert.ok(sx.max >= 16 && sx.max < 100, 'les générations les plus proches d’abord : ' + sx.max); assert.equal(sx.n, 40000);
        });

        await check('aucune erreur PHP dans le journal du serveur', async () => {
            assert.doesNotMatch(errLog, /PHP (Warning|Fatal|Notice|Deprecated|Parse)/, errLog.split('\n').filter(l => /PHP (Warning|Fatal|Notice|Deprecated|Parse)/.test(l)).slice(0, 5).join('\n'));
        });
    } finally {
        if (proc) proc.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    if (failed) { console.log(`\n${failed} échec(s)`); process.exit(1); }
    console.log('\nTout est bon.');
})().catch(e => { console.error(e); process.exit(1); });
