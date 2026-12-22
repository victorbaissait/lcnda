#!/usr/bin/env node
/* Tests du lot « mots-memoire » : 🟩 Le mot en six essais, 🔠 Les lettres voisines, ✍️ Lis le vrai mot de l'acte, 📰 Mots fléchés de la famille,
 * 🔮 Pense à un ancêtre (l'app devine), 🎵 La mélodie à répéter, 👀 Le Kim des visages.
 *   node tests/test-jeux-mots-memoire.js          moteur (Node) puis un court passage dans le navigateur (base d'essai de tests/prendre-depuis-seed.js)
 *   NO_BROWSER=1 node tests/test-jeux-mots-memoire.js   le moteur seul
 * Le moteur : assets/js/app-jeu-mots-memoire-moteur.js ; les écrans : app-jeu-mots-memoire.js, app-jeu-mots-memoire2.js ; le serveur : lib/jeu_mots_actes.php.
 * Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE). */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {spawnSync} = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const L = require('../assets/js/app-jeu-famille-logique.js');
const G = require('../assets/js/app-jeu-plateau3-mots-moteur.js');
const F2 = require('../assets/js/app-jeu-famille2-moteur.js');
const M = require('../assets/js/app-jeu-mots-memoire-moteur.js');

let failures = 0, passed = 0;
const ok = n => { passed++; console.log('  ✓ ' + n); };
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n    ')); } }

const T = G.buildTrie(G.parseDico(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'assets/dico/fr-mots.txt.gz'))).toString('utf8')));
const isWord = w => G.hasWord(T, w);
// des personnes inventées : des décédées, et des fiches qui ne doivent JAMAIS sortir (vivant, confidentielle, « respect »)
const P = (id, first, last, extra = {}) => ({id, first, last, name: `${first} ${last}`, g: extra.g || 'm', dy: 1850, ddate: {y: 1850}, by: 1790, btown: 'Treignac', job: 'meunier', ...extra});
const DEAD = [P(1, 'Antoine', 'MAZAUD'), P(2, 'Jeanne', 'LACOMBE', {g: 'f', btown: 'Chamberet', job: 'fileuse'}), P(3, 'Pierre', 'DURAND', {btown: 'Eymoutiers', job: 'tisserand'}),
    P(4, 'Marguerite', 'VALOMBRE', {g: 'f', btown: 'Bugeat'}), P(5, 'Baptiste', 'MAZAUD', {btown: 'Lacelle', job: 'charron'}), P(6, 'Catherine', 'DURAND', {g: 'f', btown: 'Peyrelevade'}),
    P(7, 'Léonard', 'LACOMBE', {btown: 'Meymac', job: 'laboureur'}), P(8, 'Françoise', 'VALOMBRE', {g: 'f', btown: 'Tarnac'}), P(9, 'Martial', 'MAZAUD', {btown: 'Rempnat'}),
    P(10, 'Toinette', 'DURAND', {g: 'f', btown: 'Soudaine'})];
const SECRET = [P(90, 'Zéphirin', 'VIVANTMAZAUD', {living: true, dy: null, ddate: null, btown: 'Vivantville', job: 'vivantier'}),
    P(91, 'Barnabé', 'SECRETDURAND', {priv: true, btown: 'Secretbourg', job: 'secretier'}), P(92, 'Isidore', 'RESPECTLACOMBE', {mem: true, btown: 'Respectville'})];
const BAD = /VIVANT|SECRET|RESPECT|Zéphirin|Barnabé|Isidore|ZEPHIRIN|BARNABE|ISIDORE/i;

async function engine() {
    console.log('— moteur');
    await t('🟩 couleurs des lettres, lettres en double comprises', () => {
        assert.deepEqual(M.six.score('ALLEE', 'LILAS'), ['mal', 'mal', 'ok', 'non', 'non']);
        assert.deepEqual(M.six.score('MOULIN', 'MOULIN'), Array(6).fill('ok'));
        assert.deepEqual(M.six.score('EEEEE', 'ARBRE'), ['non', 'non', 'non', 'non', 'ok']);
        assert.deepEqual(M.six.score('RRAAA', 'ARBRE'), ['mal', 'ok', 'mal', 'non', 'non']);
    });
    await t('🟩 essai : bonne longueur, dans le dictionnaire (ou tout accepté sans dictionnaire / option)', () => {
        assert.equal(M.six.valid('maison', 6, {isWord}).ok, true);
        assert.equal(M.six.valid('maiso', 6, {isWord}).why, 'long');
        assert.equal(M.six.valid('zzzzqq', 6, {isWord}).why, 'mot');
        assert.equal(M.six.valid('zzzzqq', 6, {isWord, free: true}).ok, true);
        assert.equal(M.six.valid('zzzzqq', 6, {}).ok, true);
        assert.equal(M.six.valid('Élodie', 6, {isWord, list: [{l: 'ELODIE'}]}).ok, true);
    });
    await t('🟩 le mot du jour : le même pour tout le monde le même jour, un autre le lendemain (souvent)', () => {
        const {list} = M.six.pool('vieux', []); assert.ok(list.length >= 30, list.length);
        assert.equal(M.six.pick(list, '2026-12-21:vieux').l, M.six.pick(list, '2026-12-21:vieux').l);
        const days = new Set(Array.from({length: 10}, (_, i) => M.six.pick(list, `2026-12-${10 + i}:vieux`).l)); assert.ok(days.size >= 6, days.size);
        assert.equal(M.dayKey(new Date(2026, 0, 5)), '2026-01-05');
    });
    await t('🟩 prénoms et villages de l’arbre : seulement les personnes décédées ; trop peu → vieux mots', () => {
        const pr = M.six.treeWords([...DEAD, ...SECRET], 'prenoms'), vi = M.six.treeWords([...DEAD, ...SECRET], 'villages');
        assert.ok(pr.some(x => x.l === 'ANTOINE')); assert.ok(vi.some(x => x.l === 'CHAMBERET'));
        [...pr, ...vi].forEach(x => assert.ok(!BAD.test(x.w) && !BAD.test(x.l), x.w));
        const small = M.six.pool('prenoms', SECRET); assert.equal(small.fallback, true); small.list.forEach(x => assert.ok(!BAD.test(x.l)));
        const p = M.six.pool('tout', [...DEAD, ...SECRET]); p.list.forEach(x => assert.ok(!BAD.test(x.l), x.l));
    });
    await t('🟩 partage : les carrés sans le mot ; mode daltonien : d’autres couleurs', () => {
        const rows = [{l: 'MAISON', s: M.six.score('MAISON', 'MOULIN')}, {l: 'MOULIN', s: M.six.score('MOULIN', 'MOULIN')}];
        const s = M.six.share(rows, {day: '21/12/2026', won: true}); assert.match(s, /2\/6/); assert.ok(!/MOULIN|MAISON/.test(s)); assert.match(s, /🟩🟩🟩🟩🟩🟩/);
        assert.match(M.six.share(rows, {won: true, cb: true}), /🟧/); assert.match(M.six.share([rows[0]], {won: false}), /X\/6/);
        const k = M.six.keys(rows); assert.equal(k.M, 'ok'); assert.equal(k.A, 'non');
    });
    await t('🟩 une partie entière : un joueur qui raisonne trouve en six essais au plus', () => {
        const {list} = M.six.pool('vieux', []); let won = 0;
        list.slice(0, 40).forEach((a, i) => { const r = M.six.solve(a.l, list, L.rng('s' + i)); if (r.won) won++; assert.ok(r.rows.length <= 6); });
        assert.ok(won >= 34, won);
    });
    await t('🔠 grille, chemins de lettres voisines, mots refusés (court, déjà, hors grille, pas un mot)', () => {
        const n = 4, grid = ['C', 'H', 'A', 'T', 'E', 'O', 'R', 'S', 'L', 'U', 'I', 'N', 'M', 'P', 'E', 'D'];
        assert.ok(M.voisines.path(grid, n, 'CHAT')); assert.ok(M.voisines.path(grid, n, 'CHOU'));
        assert.ok(M.voisines.path(grid, n, 'CHATS')); assert.equal(M.voisines.path(grid, n, 'CHATC'), null, 'pas deux fois la même case');
        const j = (w, o = {}) => M.voisines.judge(w, grid, n, {min: 3, isWord, ...o});
        assert.equal(j('chat').ok, true); assert.equal(j('ch').why, 'court'); assert.equal(j('chat', {have: ['CHAT']}).why, 'deja');
        assert.equal(j('lapin').why, 'grille'); assert.equal(j('chou').ok, true); assert.equal(j('hor').why, 'mot');
        assert.equal(j('hor', {extra: new Set(['HOR'])}).ok, true);
        assert.deepEqual(M.voisines.neigh(4, 0).sort((a, b) => a - b), [1, 4, 5]); assert.equal(M.voisines.neigh(4, 5).length, 8);
        const g = M.voisines.grid(5, L.rng('x')); assert.equal(g.length, 25); const v = g.filter(x => /^[AEIOUY]/.test(x)).length; assert.ok(v >= 7 && v <= 14, v);
    });
    await t('🔠 une partie entière à trois (une personne, deux ordinateurs) : points, mots en commun, gagnant', () => {
        const m = M.voisines.make(4, 'partie', T, 3), all = M.voisines.solve(m.grid, 4, T, 3);
        assert.ok(all.length >= 20, all.length); all.forEach(w => assert.ok(M.voisines.path(m.grid, 4, w), w));
        const me = all.slice(0, 6), fac = M.voisines.ai(all, 'facile', L.rng('a')), dif = M.voisines.ai(all, 'difficile', L.rng('b'));
        assert.ok(dif.length > fac.length);
        const res = M.voisines.compare([me, fac, dif], {uniques: true});
        res.forEach((r, i) => assert.equal(r.total, r.words.reduce((s, x) => s + x.pts, 0), 'total ' + i));
        const shared = res[0].words.filter(x => x.shared); shared.forEach(x => assert.equal(x.pts, 0));
        const free = M.voisines.compare([me, fac, dif], {uniques: false}); assert.ok(free[0].total >= res[0].total);
        assert.equal(M.voisines.points('CHAT'), 1); assert.equal(M.voisines.points('MAISON'), 3); assert.equal(M.voisines.points('MOULINIER'), 11);
    });
    await t('✍️ mots découpés : boîtes de mots exactes (lecture approfondie) ou ligne coupée au mieux ; jamais les marges ni les signatures', () => {
        const body = 'Le douze mars mil sept cent quatre vingt cinq\na été baptisé Antoine fils légitime\nSignature du curé';
        const zones = [{x: 100, y: 50, w: 900, h: 60, s: 0, e: 45, wb: [[3, 8, 140, 260], [9, 13, 270, 350]]}, {x: 100, y: 120, w: 900, h: 60, s: 46, e: 82}, {x: 100, y: 190, w: 600, h: 60, s: 83, e: 101, kind: 'sign'}];
        const boxes = (text, z, s, e) => { // comme ext.txCtx.wordBoxes : exact si la boîte est donnée, sinon au prorata dans la ligne
            const zz = z.find(q => s >= q.s && e <= q.e); if (!zz) return []; const wb = (zz.wb || []).find(b => b[0] === s && b[1] === e);
            if (wb) return [{x: wb[2], y: zz.y, w: wb[3] - wb[2], h: zz.h, exact: true}];
            const k = (s - zz.s) / (zz.e - zz.s), k2 = (e - zz.s) / (zz.e - zz.s); return [{x: zz.x + zz.w * k, y: zz.y, w: zz.w * (k2 - k), h: zz.h, exact: false}]; };
        const acts = [{id: 1, title: 'Baptême', filename: 'img003.png', body, zones}];
        const w = M.actes.words(acts, boxes);
        assert.ok(w.length >= 8, w.length); assert.ok(!w.some(x => /Signature|curé/.test(x.t)), 'pas la signature');
        const dz = w.find(x => x.t === 'douze'); assert.equal(dz.exact, true); assert.equal(dz.x, 140);
        const bp = w.find(x => x.t === 'baptisé'); assert.equal(bp.exact, false); assert.ok(bp.x > 100 && bp.x < 1000);
        assert.ok(w.every(x => x.line && x.ctx && x.t.length >= 3));
        const R = L.rng('c'), c = M.actes.choices(dz, w, R); assert.equal(c.length, 4); assert.ok(c.includes('douze')); assert.equal(new Set(c.map(x => x.toLowerCase())).size, 4);
        assert.deepEqual([M.actes.check('DOUZE', 'douze').pts, M.actes.check('baptise', 'baptisé').pts, M.actes.check('baptisa', 'baptisé').pts, M.actes.check('xyz', 'douze').pts], [2, 2, 1, 0]);
        const cr = M.actes.crop({x: 5, y: 5, w: 40, h: 20}, 50, 30, 0.25); assert.ok(cr.x >= 0 && cr.y >= 0 && cr.x + cr.w <= 50 && cr.y + cr.h <= 30);
        assert.equal(M.actes.pick(w, 5, L.rng('p')).length, 5);
    });
    await t('📰 mots fléchés : définitions tirées des fiches (jamais un vivant ni une fiche confidentielle), grille remplie jusqu’au bout', () => {
        const D = F2.demo(), pool = L.pool({...D, persons: [...D.persons, ...SECRET.map(p => ({...p}))]}, {scope: 'all'});
        assert.ok(!pool.some(p => BAD.test(p.name)), 'le tri des jeux écarte les fiches secrètes');
        const cl = M.fleches.clues(pool, D.families); assert.ok(cl.length >= 8, cl.length); cl.forEach(c => assert.ok(!BAD.test(c.w) && !BAD.test(JSON.stringify(c.v)), c.w));
        const m = M.fleches.make(cl, 9, 'grille'); assert.ok(m && m.placed.length >= 5, m && m.placed.length);
        Object.keys(m.clues).forEach(k => assert.ok(!m.cells[k], 'une définition n’est pas sur une lettre'));
        m.placed.forEach((p, i) => { if (m.extra.includes(i)) return; const k = p.dir === 'h' ? `${p.r},${p.c - 1}` : `${p.r - 1},${p.c}`; assert.ok(m.clues[k]?.includes(i), 'la case de définition précède le mot ' + p.w); });
        const typed = {}; Object.entries(m.cells).forEach(([k, v]) => { typed[k] = v; }); assert.ok(M.fleches.done(m, typed));
        const k0 = Object.keys(m.cells)[0]; typed[k0] = typed[k0] === 'A' ? 'B' : 'A'; assert.ok(!M.fleches.done(m, typed)); assert.deepEqual(M.fleches.wrong(m, typed), [k0]);
    });
    await t('🔮 l’app devine : questions qui coupent bien, elle trouve le plus souvent ; jamais de vivant ni de fiche confidentielle', () => {
        const D = F2.demo(), pool = L.pool({...D, persons: [...D.persons, ...SECRET]}, {scope: 'all'});
        const cands = M.devine.people([...pool, ...SECRET], D); assert.ok(!cands.some(p => BAD.test(p.name)));
        const qs = M.devine.questions(cands); assert.ok(qs.some(q => q.id === 'mar:1') || qs.some(q => q.id.startsWith('kids')), 'questions sur les mariages ou les enfants');
        qs.forEach(q => assert.ok(q.yes > 0 && q.no > 0, q.id));
        let found = 0, nq = 0; cands.forEach(s => { const r = M.devine.play(cands, s); if (r.found) found++; nq += r.questions; assert.ok(r.questions <= 20, r.questions); });
        assert.ok(found / cands.length >= 0.75, `${found}/${cands.length}`); assert.ok(nq / cands.length <= 14, nq / cands.length);
        const best = M.devine.best(cands, [], qs); const y = best.yes, n = best.no; assert.ok(Math.min(y, n) / (y + n) >= 0.25, `${y}/${n}`);
    });
    await t('🎵 mélodie : suite, vérification, tempo, ordinateur, une partie entière à deux', () => {
        const s = M.melodie.seq('m', 4, 30); assert.equal(s.length, 30); assert.ok(s.every(x => x >= 0 && x < 4)); assert.deepEqual(s, M.melodie.seq('m', 4, 30));
        assert.equal(M.melodie.check([1, 2, 3], [1]), 'continue'); assert.equal(M.melodie.check([1, 2, 3], [1, 2, 3]), 'ok'); assert.equal(M.melodie.check([1, 2, 3], [1, 3]), 'faux');
        assert.ok(M.melodie.tempo(10, 'vite') < M.melodie.tempo(1, 'lent')); assert.equal(M.melodie.NOTES.length, 6);
        // une partie entière : la personne répète sans faute jusqu'à 25 notes, l'ordinateur « facile » finit par se tromper
        const alive = [true, true]; let len = 1, turn = 0, rounds = 0;
        while (alive.filter(Boolean).length > 1 && rounds < 200) { rounds++;
            const q = s.slice(0, len); const input = turn === 0 ? (len >= 25 ? [(q[0] + 1) % 4] : q.slice()) : q.map((x, k) => (k === M.melodie.ai(q, 'facile', L.rng(`${len}`)) ? (x + 1) % 4 : x));
            let r = 'continue'; for (let k = 1; k <= input.length && r === 'continue'; k++) r = M.melodie.check(q, input.slice(0, k));
            if (r === 'faux') alive[turn] = false; const nx = M.melodie.next(alive, turn); if (nx === null) { len++; turn = alive.findIndex(Boolean); } else turn = nx; }
        assert.deepEqual(alive, [true, false]); assert.ok(len < 25, len);
        let errs = 0; for (let i = 0; i < 100; i++) if (M.melodie.ai(s.slice(0, 8), 'facile', L.rng('f' + i)) >= 0) errs++; let errs2 = 0; for (let i = 0; i < 100; i++) if (M.melodie.ai(s.slice(0, 8), 'difficile', L.rng('f' + i)) >= 0) errs2++;
        assert.ok(errs > errs2, `${errs} ${errs2}`);
    });
    await t('👀 Kim : un visage disparaît ou deux s’échangent ; réponses vérifiées ; seulement des personnes jouables', () => {
        const D = F2.demo(), pool = L.pool({...D, persons: [...D.persons, ...SECRET]}, {scope: 'all'});
        assert.ok(!pool.some(p => BAD.test(p.name)));
        const r = M.kim.round(pool, 8, 'disparait', 'k'); assert.equal(r.before.length, 8); assert.equal(r.after.filter(x => !x).length, 1);
        assert.equal(r.choices.length, 4); assert.ok(r.choices.includes(r.gone)); assert.ok(M.kim.check(r, r.gone)); assert.ok(!M.kim.check(r, r.choices.find(x => x !== r.gone)));
        const e = M.kim.round(pool, 16, 'echange', 'k2'); assert.equal(e.kind, 'echange'); assert.notDeepEqual(e.before, e.after);
        assert.ok(M.kim.check(e, [e.cells[1], e.cells[0]])); assert.ok(!M.kim.check(e, [e.cells[0]]));
        const kinds = new Set(Array.from({length: 20}, (_, i) => M.kim.round(pool, 6, 'les-deux', 'z' + i).kind)); assert.equal(kinds.size, 2);
        assert.ok(M.kim.watch(16) > M.kim.watch(4)); let hits = 0; for (let i = 0; i < 200; i++) if (M.kim.ai(r, 'difficile', 8, L.rng('h' + i))) hits++; assert.ok(hits > 140, hits);
    });
}

/* ── le serveur : lib/jeu_mots_actes.php (lecture seule, jamais un acte qui touche un vivant ou une fiche confidentielle) ── */
function phpSyntax() {
    console.log('— PHP');
    for (const f of ['lib/jeu_mots_actes.php', 'api.php']) { const r = spawnSync('php', ['-l', f], {cwd: ROOT, encoding: 'utf8'}); if (r.status === 0) ok('php -l ' + f); else { failures++; console.log('  ✗ php -l ' + f + '\n' + r.stdout + r.stderr); } }
}

async function browserPart() {
    console.log('— navigateur');
    if (process.env.NO_BROWSER) { console.log('  (NO_BROWSER : partie navigateur sautée)'); return; }
    let start; try { ({start} = require('./prendre-depuis-seed.js')); require.resolve('playwright', {paths: [ROOT, '/opt/node22/lib/node_modules']}); } catch (_) { console.log('  (Playwright absent : partie navigateur sautée)'); return; }
    const B = await start({viewport: {width: 390, height: 844}}); const {page, stop, errs} = B;
    const KEYS = ['motsix', 'voisines', 'vraimot', 'fleches', 'devine', 'melodie', 'kimvisages'];
    const cerr = []; page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) cerr.push(m.text()); });
    try {
        // des lignes de l'image et des boîtes de mots pour l'acte 1 (comme après « ✨ Lire l'acte »)
        const body = 'Le douze mars mil sept cent quatre vingt cinq\na été baptisé Antoine fils légitime de Pierre MAZAUD meunier';
        const dj = {status: 'checked', people: [{name: 'Jean MAZAUD'}], zones: [{x: 0, y: 0, w: 8, h: 3, s: 0, e: 45, wl: 45, wb: [[3, 8, 1, 3], [9, 13, 3, 5]]}, {x: 0, y: 3, w: 8, h: 3, s: 46, e: body.length}]};
        const py = spawnSync('python3', ['-c', 'import sqlite3,sys,json;c=sqlite3.connect(sys.argv[1]);c.execute("UPDATE act_transcriptions SET body=?, data_json=? WHERE id=1",(sys.argv[2],sys.argv[3]));c.commit()', path.join(B.tmp, 'genealogy.sqlite'), body, JSON.stringify(dj)], {encoding: 'utf8'});
        assert.equal(py.status, 0, py.stderr);
        await page.waitForFunction(k => window.LCNDA_LAZY?.load('jeux') && k.every(x => window.LCNDA_JEUX_FAMILLE?.KEYS?.includes(x)), KEYS, {timeout: 30000});
        await page.evaluate(async () => { document.documentElement.classList.add('a11y-calm'); await window.LCNDA_APP.setModule('jeu'); });
        await page.waitForSelector('select[name="variant"]');
        const setupOn = async key => { if (!await page.$('select[name="variant"]')) { await page.click('[data-jf-new]'); await page.waitForSelector('select[name="variant"]'); } await page.selectOption('select[name="variant"]', key); await page.waitForSelector(`.jf-${key} #jf-setup-form`); };
        const startGame = async key => { await page.evaluate(() => document.querySelector('#jf-setup-form [type=submit]').click()); await page.waitForSelector('[data-jf-play] .jp-bar', {timeout: 20000}); const g = await page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]); assert.equal(g.kind, key); return g; };
        const noOverflow = async what => { const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(o <= 1, `${what} : ${o} px de trop`); };
        await t('les 7 jeux sont dans « Jeu ▾ »', async () => { const opts = await page.$$eval('select[name="variant"] option', l => l.map(o => o.value)); KEYS.forEach(k => assert.ok(opts.includes(k), k)); });
        await t('🟩 réglages en radios empilées et ⚙️ Réglages avancés ; une partie libre jouée au clavier à l’écran jusqu’au bout', async () => {
            await setupOn('motsix'); assert.ok(await page.$('.jmm-radios input[name="jmm-src"][value="villages"]')); assert.ok(await page.$('details.jmm-adv summary'));
            await page.check('input[name="jmm-kind"][value="libre"]'); await page.check('input[name="jmm-src"][value="vieux"]');
            const g = await startGame('motsix'); const ans = g.ans.l; assert.ok(ans.length >= 5);
            // un essai qui n'est pas un mot : refusé avec un message, la ligne reste à corriger
            for (const ch of 'ZZZZZZZZZZ'.slice(0, ans.length)) await page.click(`[data-jms-k="${ch}"]`); await page.click('[data-jms-k="ENTER"]');
            await page.waitForSelector('.jms-msg'); assert.equal((await page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0])).rows.length, 0);
            for (let k = 0; k < ans.length; k++) await page.click('[data-jms-k="BACK"]');
            for (const ch of ans) await page.click(`[data-jms-k="${ch}"]`); await page.click('[data-jms-k="ENTER"]'); await page.waitForSelector('[data-jms-share]');
            const g2 = await page.evaluate(() => window.LCNDA_JEUX_FAMILLE._games()[0]);
            assert.ok(g2.finished); assert.ok(await page.$('[data-jms-share]')); await noOverflow('mot en six essais');
        });
        await t('🔠 lettres voisines : chrono lancé, un mot tapé est jugé, ⏹ J’ai fini → résultats et mots possibles', async () => {
            await setupOn('voisines'); const g = await startGame('voisines'); await page.click('[data-jvo-go]');
            const w = g.all.find(x => x.length >= 3); await page.fill('[data-jvo-in]', w.toLowerCase()); await page.press('[data-jvo-in]', 'Enter');
            await page.waitForFunction(x => window.LCNDA_JEUX_FAMILLE._games()[0].lists[0].includes(x), w);
            await page.click('[data-jvo-end]'); await page.waitForSelector('.jvo-res'); assert.ok(await page.$('.jvo-more')); await noOverflow('lettres voisines');
        });
        await t('✍️ vrai mot : des mots de l’acte transcrit, découpés dans l’image ; réponse et ligne entière', async () => {
            await setupOn('vraimot'); await page.click('[data-jf-seg="rounds"][data-v="5"]'); const g = await startGame('vraimot');
            assert.equal(g.items.length, 5); g.items.forEach(it => assert.ok(body.includes(it.t), it.t)); assert.ok(g.items.some(it => it.exact));
            await page.waitForSelector('[data-jva-cv]'); const it = g.items[0]; await page.click(`[data-jva-c="${it.t}"]`);
            await page.waitForSelector('.jva-ans.is-ok'); assert.ok(await page.$('[data-jva-line]')); await noOverflow('vrai mot');
            const st = await page.evaluate(() => window.LCNDA_APP.api('jeu_mots_actes')); assert.ok(st.stats.with_zones >= 1); assert.ok(st.acts.every(a => a.filename && Array.isArray(a.zones)));
        });
        await t('📰 mots fléchés : définitions dans les cases, lettres tapées, ✓ Vérifier, 👁 solution', async () => {
            await setupOn('fleches'); const g = await startGame('fleches'); assert.ok(g.m.placed.length >= 3);
            assert.ok(await page.$('.jfl-clue [data-jfl-w]')); await page.click('[data-jfl-w="0"]'); await page.click('[data-jfl-k="Z"]'); await page.click('[data-jfl-check]');
            await page.click('[data-jfl-give]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].finished);
            const txt = await page.textContent('.jfl'); assert.ok(!/VIVANT|SECRET/i.test(txt)); await noOverflow('mots fléchés');
        });
        await t('🔮 l’app devine : questions oui / non / je ne sais pas, puis une proposition', async () => {
            await setupOn('devine'); await startGame('devine'); await page.click('[data-jdv-go]');
            for (let k = 0; k < 40 && !(await page.$('[data-jdv-v]')) && !(await page.$('.jf2-done')); k++) { const a = ['oui', 'non', 'inconnu'][k % 3]; await page.click(`[data-jdv-a="${a}"]`); }
            assert.ok(await page.$('[data-jdv-v]') || await page.$('.jf2-done')); await noOverflow('l’app devine');
        });
        await t('🎵 mélodie sans le son : la suite se montre, on la répète, une note de plus', async () => {
            await setupOn('melodie'); await page.check('input[name="jmm-look"][value="formes"]'); const g = await startGame('melodie');
            await page.evaluate(() => { const g = window.LCNDA_JEUX_FAMILLE._games()[0]; g.cfg.sound = false; });
            await page.click('[data-jml-go]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'play', null, {timeout: 10000});
            await page.click(`[data-jml="${g.seq[0]}"]`); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].len === 2, null, {timeout: 10000});
            await noOverflow('mélodie');
        });
        await t('👀 Kim des visages : regarder, cacher, répondre', async () => {
            await setupOn('kimvisages'); await page.click('[data-jf-seg="n"][data-v="6"]'); const g = await startGame('kimvisages');
            await page.click('[data-jkm-go]'); await page.click('[data-jkm-done]'); await page.waitForFunction(() => window.LCNDA_JEUX_FAMILLE._games()[0].phase === 'answer', null, {timeout: 10000});
            const r = g.rounds[0];
            if (r.kind === 'echange') { await page.click(`[data-jkm-cell="${r.cells[0]}"]`); await page.click(`[data-jkm-cell="${r.cells[1]}"]`); await page.click('[data-jkm-ok]'); }
            else await page.click(`[data-jkm-c="${r.gone}"]`);
            await page.waitForSelector('.jva-ans.is-ok'); await noOverflow('Kim');
        });
        await t('thème sombre : les jeux restent lisibles (fond des cases sombre ou clair, texte contrasté)', async () => {
            await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const c = await page.evaluate(() => { const el = document.querySelector('.jva-ans, .jkm-cell'); const s = getComputedStyle(el); return [s.backgroundColor, s.color]; });
            assert.notEqual(c[0], c[1]); await noOverflow('sombre');
        });
        await t('pas d’erreur dans la console ni de plantage', async () => { assert.deepEqual(errs, []); assert.deepEqual(cerr, []); });
    } finally { await stop(); }
}

(async () => {
    console.log('🔤 🧠 Jeux de mots et de mémoire (lot « mots-memoire »)');
    await engine(); phpSyntax(); await browserPart();
    console.log(`\n${passed} réussi(s), ${failures} échec(s)`);
    process.exit(failures ? 1 : 0);
})();
