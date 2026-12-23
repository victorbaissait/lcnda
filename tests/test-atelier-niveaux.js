'use strict';
/**
 * Test du 🛠 Atelier de niveaux du 📦 Pousse-cartons (app-jeu-atelier-niveaux*.js).
 *     node tests/test-atelier-niveaux.js          (NO_BROWSER=1 : sans la partie navigateur)
 * 1. Node : le code à partager (aller-retour des 3 parties), le refus des codes et fichiers abîmés ou trafiqués, chaque sorte
 *    d'erreur des vérifications, un niveau fait dans l'atelier joué par le moteur de sa partie, le résolveur (trouvé / impossible prouvé),
 *    les outils (tourner, miroir, taille, remplir, rectangle), la salle au hasard, les étoiles.
 * 2. Navigateur (php -S + Playwright) : dessiner un niveau à la souris, les vérifications, le jouer jusqu'au bout → vérifié,
 *    une modification l'efface, 🔍 le résolveur et le pas à pas, partager le code → l'ajouter → le jouer, le fichier « niveaux »,
 *    le QR code (lu par le lecteur de l'app), Mes niveaux et ↶ Annuler, 1440 / 390 / sombre, kiosque en lecture seule,
 *    aucune requête vers l'extérieur, aucune erreur JavaScript, aucune fenêtre confirm / prompt / alert.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const M = require('../assets/js/app-jeu-atelier-niveaux-moteur.js');
const CALC = require('../assets/js/app-jeu-atelier-niveaux-calcul.js');
const E = M.engines();

let failures = 0;
const ok = msg => console.log('  ✓ ' + msg);
async function t(name, fn) { try { await fn(); ok(name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }
/** une grille de l'atelier : décor et objets ligne par ligne (même largeur) */
const mk = (part, d, o, x = {}) => ({part, w: d[0].length, h: d.length, d: [...d.join('')], o: [...(o || d.map(r => ' '.repeat(r.length))).join('')], x: M.cleanX(part, x)});
const keys = g => M.checks(g, E).filter(c => c.ok === false).map(c => c.k);
const WALLS = ['#######', '#     #', '#     #', '#     #', '#######'];
// des salles originales, faites pour ce test
const P1 = mk(1, ['#######', '#     #', '#   . #', '#     #', '#######'], ['       ', '       ', '  @$   ', '       ', '       ']);
const P2 = mk(2, ['########', '#      #', '#     a#', '#  .   #', '########'], ['        ', '        ', '  @A    ', '   $    ', '        ']);
const P3 = mk(3, ['#######', '#     #', '#  ~. #', '#     #', '#######'], ['       ', '       ', ' @$    ', '       ', '       ']);
const SOL = {1: 'r', 2: 'rrr', 3: 'rr'};

function nodePart() {
    console.log('🛠 Atelier de niveaux · Node');
    return (async () => {
        await t('les trois salles de test sont justes et se gagnent avec leur solution (le moteur de chaque partie)', async () => {
            for (const [p, g] of [[1, P1], [2, P2], [3, P3]]) {
                assert.deepEqual(keys(g), [], `partie ${p} : ${JSON.stringify(M.checks(g, E).filter(c => c.ok === false))}`);
                const r = M.replay(g, SOL[p], E); assert.equal(r.won, true, `partie ${p}`); assert.ok(r.pushes >= 1);
            }
            // le niveau va bien dans le moteur de sa partie (format des niveaux du jeu)
            assert.deepEqual(M.toLevel(P1), ['#######', '#     #', '# @$. #', '#     #', '#######']);
            const l2 = M.toLevel(P2, 'u-x'); assert.equal(l2.id, 'u-x'); assert.ok(l2.mech.includes('cotes')); assert.ok(E.p2.parse(l2));
            const l3 = M.toLevel(P3, 'u-y'); assert.equal(l3.id, 'u-y'); assert.ok(E.p3.parse(l3));
        });
        await t('code : aller-retour des trois parties (nom, réglages, solution rejouée → « vérifié par son auteur »)', async () => {
            const g2 = M.copy(P2); g2.x = M.cleanX(2, {pushes: 40, pulls: 0, dark: 0});
            const g3 = M.copy(P3);
            for (const [g, sol, name] of [[P1, SOL[1], 'Le grenier de VALOMBRE'], [g2, SOL[2], 'La cave des DURAND'], [g3, SOL[3], 'Les réserves LACOMBE']]) {
                const code = M.encode({...g, name, ver: {n: 1, sol}});
                assert.match(code, new RegExp(`^PC${g.part}-${g.w}x${g.h}-[A-Za-z0-9_-]+-[0-9a-z]{4}$`)); assert.ok(code.length < 400, code.length);
                const r = M.decode(code, E); assert.equal(r.ok, true, JSON.stringify(r));
                assert.equal(r.level.d.join(''), g.d.join('')); assert.equal(r.level.o.join(''), g.o.join('')); assert.equal(r.level.name, name);
                assert.deepEqual(r.level.x, M.cleanX(g.part, g.x)); assert.equal(r.level.ver.by, 'auteur'); assert.equal(r.level.ver.sig, M.sig(g));
                // les espaces et retours à la ligne (un SMS coupé) ne gênent pas
                assert.equal(M.decode(code.slice(0, 20) + '\n ' + code.slice(20), E).ok, true);
            }
            // années de la partie 3 et ronde du gardien voyagent aussi
            const g = mk(3, ['#######', '#   . #', '#     #', '#     #', '#######'], ['       ', '  J    ', '  @    ', '       ', '       '], {ans: [1852]});
            const c = M.encode({...g, name: 'x', ver: {n: 1, sol: 'lurr'}}); const r = M.decode(c, E);
            assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(r.level.x.ans.slice(0, 1), [1852]);
        });
        await t('code : refusé s’il est abîmé, trafiqué, trop long, sans solution, avec une solution fausse ou un signe inconnu', async () => {
            const code = M.encode({...P1, name: 'n', ver: {n: 1, sol: 'r'}});
            const bad = [
                ['', /pas un code/], ['bonjour', /pas un code/], ['PC4-7x5-abc-abcd', /pas un code/],
                [code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a'), /abîmé/],
                [(k => code.slice(0, k) + (code[k] === 'A' ? 'B' : 'A') + code.slice(k + 1))(code.indexOf('-', 5) + 4), /abîmé/],
                ['PC1-7x5-' + 'A'.repeat(9000) + '-abcd', /trop long/],
            ];
            for (const [c, re] of bad) { const r = M.decode(c, E); assert.equal(r.ok, false, c.slice(0, 30)); assert.match(r.err, re, c.slice(0, 30)); }
            // fabriqués avec un bon contrôle : le contenu est alors vérifié pour lui-même
            const forge = (head, J) => { const data = Buffer.from(JSON.stringify(J)).toString('base64url'); return `${head}-${data}-${M.hash(head + data).slice(-4)}`; };
            const base = {v: 1, p: 1, w: 7, h: 5, t: M.rle(P1.d.join('')), o: M.rle(P1.o.join('')), n: 'x', a: 1, s: 'r'};
            const cases = [
                [{...base}, null],
                [{...base, s: undefined, a: undefined}, /pas été vérifié/],
                [{...base, s: 'l'}, /ne finit pas/],
                [{...base, t: M.rle(P1.d.join('')).replace('.', 'Z')}, /signe inconnu/],
                [{...base, o: M.rle(P1.o.join('')).replace('$', 'A')}, /signe inconnu/],
                [{...base, v: 2}, /plus récente/],
                [{...base, x: {pu: 3}}, /réglage inconnu/],
                [{...base, w: 30}, /Taille|abîmé/],
                [{...base, t: M.rle(P1.d.join('').replace('#     #', '       '))}, /erreur/],
            ];
            for (const [J, re] of cases) {
                const r = M.decode(forge(`PC1-${J.w}x5`, J), E);
                if (re === null) assert.equal(r.ok, true, JSON.stringify(r)); else { assert.equal(r.ok, false, JSON.stringify(J).slice(0, 80)); assert.match(r.err, re); }
            }
            const big = M.decode(forge('PC1-30x30', {...base, w: 30, h: 30}), E); assert.equal(big.ok, false); assert.match(big.err, /Taille|abîmé/);
            const y = M.decode(forge('PC3-7x5', {...base, p: 3, x: {ans: [99999]}}), E); assert.equal(y.ok, false); assert.match(y.err, /année/);
        });
        await t('fichier « niveaux » : aller-retour avec les records de la famille ; fichiers abîmés refusés, niveaux faux écartés un par un', async () => {
            const f = M.fileOf([{...P1, name: 'Un', ver: {n: 1, sol: 'r'}, recs: [{who: 'Mamie', v: 1}]}, {...P3, name: 'Trois', ver: {n: 2, sol: 'rr'}}]);
            assert.equal(f.format, 'lcnda-niveaux'); assert.equal(f.levels.length, 2);
            const r = M.readFile(JSON.stringify(f), E); assert.equal(r.ok, true); assert.equal(r.levels.length, 2); assert.deepEqual(r.levels[0].recs, [{who: 'Mamie', v: 1}]);
            f.levels.push({code: 'PC1-7x5-zzz-abcd'}, {code: 42}); const r2 = M.readFile(JSON.stringify(f), E); assert.equal(r2.levels.length, 2); assert.equal(r2.refused.length, 2);
            for (const bad of ['', '{}', '[]', 'pas du json', JSON.stringify({format: 'autre', levels: []}), JSON.stringify({format: 'lcnda-niveaux', v: 9, levels: []}), JSON.stringify({format: 'lcnda-niveaux', v: 1, levels: Array(501).fill({code: ''})})]) assert.equal(M.readFile(bad, E).ok, false, bad.slice(0, 40));
            assert.equal(M.readFile('x'.repeat(5 * 1024 * 1024), E).ok, false);
        });
        await t('vérifications : chaque sorte d’erreur est trouvée (et la case entourée quand il y en a une)', async () => {
            const no = M.copy(P1); no.o = no.o.map(c => (c === '@' ? ' ' : c)); assert.ok(keys(no).includes('moi'));
            const two = M.copy(P1); two.o[1 * 7 + 1] = '@'; assert.ok(keys(two).includes('moi'));
            const cnt = M.copy(P1); cnt.d[1 * 7 + 5] = '.'; assert.ok(keys(cnt).includes('compte'));
            const open = M.copy(P1); open.d[0 * 7 + 3] = ' '; assert.ok(keys(open).includes('ferme'));
            const out = M.copy(P1); out.d = [...'#######' + '#  #  #' + '#  #. #' + '#  #  #' + '#######']; out.o = [...'       ' + '       ' + ' @$    ' + '       ' + '       '];
            assert.ok(keys(out).includes('dehors') || keys(out).includes('ferme'));
            const corner = M.copy(P1); corner.o = corner.o.map(c => (c === '$' ? ' ' : c)); corner.o[1 * 7 + 1] = '$';
            const ck = M.checks(corner, E).find(c => c.k === 'coin'); assert.equal(ck.ok, false); assert.deepEqual(ck.cells, [8]);
            const wallObj = M.copy(P1); wallObj.o[0] = '$'; wallObj.d[2 * 7 + 1] = '.'; assert.ok(keys(wallObj).includes('poser'));
            // partie 2 : la porte et sa clé, les monte-charges par deux
            const door = M.copy(P2); door.d[1 * 8 + 6] = '1'; assert.ok(keys(door).includes('porte'));
            door.o[1 * 8 + 1] = '1'; assert.ok(!keys(door).includes('porte'));
            const lift = M.copy(P2); lift.d[1 * 8 + 1] = 'T'; assert.ok(keys(lift).includes('monte'));
            lift.d[3 * 8 + 6] = 'T'; assert.ok(!keys(lift).includes('monte'));
            const lettered = M.copy(P2); lettered.d[2 * 8 + 6] = '.'; assert.ok(keys(lettered).includes('compte'));
            // partie 3 : un carton daté sans année, un bras sans pivot
            const dated = M.copy(P3); dated.o = dated.o.map(c => (c === '$' ? 'J' : c)); assert.ok(keys(dated).includes('dates'));
            dated.x = M.cleanX(3, {ans: [1890]}); assert.ok(!keys(dated).includes('dates'));
            const arm = M.copy(P3); arm.o[1 * 7 + 1] = '%'; assert.ok(keys(arm).includes('bras'));
            // tout juste : aucune ligne ✗
            for (const g of [P1, P2, P3]) assert.deepEqual(keys(g), []);
        });
        await t('outils : ⟳ tourner (4 fois = pareil), ⇋ miroir (2 fois = pareil), ⤡ taille (de 5 à 25), 🪣 remplir, ▭ rectangle, gomme', async () => {
            let g = M.copy(P2); for (let k = 0; k < 4; k++) g = M.rotate(g); assert.equal(M.sig(g), M.sig(P2));
            const r1 = M.rotate(P2); assert.equal(r1.w, P2.h); assert.equal(r1.h, P2.w); assert.equal(M.replay(r1, 'ddd', E).won, true);
            assert.equal(M.sig(M.mirror(M.mirror(P3))), M.sig(P3));
            const m1 = M.mirror(P1); assert.equal(M.replay(m1, 'l', E).won, true);
            const big = M.resize(P1, 40, 2); assert.equal(big.w, 25); assert.equal(big.h, 5);
            const f = M.blank(1, 9, 7); assert.ok(M.fill(f, 10, '.') > 10); assert.equal(f.d[10], '.');
            const rc = M.blank(1, 9, 7); M.rect(rc, 10, 3 * 9 + 4); assert.equal(rc.d[10], '#'); assert.equal(rc.d[2 * 9 + 2], ' ');
            const er = M.copy(P1); M.erase(er, 2 * 7 + 3); assert.equal(er.o[2 * 7 + 3], ' ');
            const big2 = M.blank(2, 9, 7); M.paint(big2, 10, M.PALETTE[2].find(e => e.k === 'grand'), '['); assert.equal(big2.o[11], ']');
        });
        await t('🎲 salle au hasard : fermée, d’un seul tenant, l’archiviste posé, même graine = même salle', async () => {
            for (let s = 1; s <= 20; s++) {
                const g = M.randomRoom(1, 11, 9, s); assert.ok(!keys(g).includes('ferme')); assert.ok(!keys(g).includes('moi'));
                assert.equal(M.sig(g), M.sig(M.randomRoom(1, 11, 9, s)));
            }
        });
        await t('résolveur : trouvé (le moins de poussées) ; impossible prouvé (tout exploré) ; pas trouvé à temps ≠ impossible', async () => {
            for (const [p, g] of [[1, P1], [2, P2], [3, P3]]) {
                const r = CALC.run(p, M.toLevel(g, 'u-s'), {max: 200000, ms: 5000}, E); assert.equal(typeof r.path, 'string', `partie ${p}`); assert.equal(M.replay(g, r.path, E).won, true);
            }
            const corner = M.copy(P1); corner.o = corner.o.map(c => (c === '$' ? ' ' : c)); corner.o[8] = '$';
            const r = CALC.run(1, M.toLevel(corner), {max: 200000, ms: 5000}, E); assert.equal(r.path, null); assert.equal(r.full, true);
            const r2 = CALC.run(2, M.toLevel(M.copy(P2), 'u-imp'), {max: 1, ms: 5000}, E); assert.ok(r2.path === null ? r2.full === false : true, 'borné : pas « impossible »');
        });
        await t('⭐ difficulté : 1 à 5 étoiles, les paliers du jeu en partie 1, plus de poussées = au moins autant d’étoiles', async () => {
            let last = 0; for (const d of [1, 12, 20, 38, 47, 70, 97, 200]) { const s = M.stars(1, d); assert.ok(s.stars >= last && s.stars >= 1 && s.stars <= 5); last = s.stars; assert.ok(M.TIER_NAMES.includes(s.tier)); }
            assert.equal(M.stars(1, 5).tier, 'Débutant'); assert.equal(M.stars(1, 500).tier, 'Grand maître');
            assert.equal(M.stars(2, 1).stars, 1); assert.equal(M.stars(3, 100).stars, 5); assert.equal(M.stars(2, 1, 200000).stars, 2);
        });
        await t('pas à pas : une image par pas, le carton arrive sur son emplacement', async () => {
            const f = M.frames(P1, 'r', E); assert.equal(f.length, 2); assert.equal(f[1].o[2 * 7 + 4], '$');
            const f3 = M.frames(P3, SOL[3], E); assert.equal(f3.length, 3);
            const f2 = M.frames(P2, SOL[2], E); assert.equal(f2.length, SOL[2].length + 1);
        });
    })();
}

/* ═════ Navigateur ═════ */
async function browserPart() {
    console.log('🛠 Atelier de niveaux · le navigateur');
    const fs = require('node:fs'), os = require('node:os'), net = require('node:net');
    const {spawn, spawnSync} = require('node:child_process');
    const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : partie navigateur sautée)'); return; } }
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-atelier-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$t = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
foreach ([['Jean', 'MAZAUD', 'deceased', 1851], ['Marie', 'LACOMBE', 'deceased', 1878], ['Pierre', 'DURAND', 'deceased', 1902], ['Louise', 'VALOMBRE', 'living', 1990]] as $i => [$f, $l, $s, $y]) {
  $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,?,?,0)")->execute([$f, $l, $i % 2 ? 'female' : 'male', $s]);
  $id = (int) $p->lastInsertId(); if ($t) $p->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text) VALUES('person',?,?,?,?)")->execute([$id, $t, $y, (string) $y]);
}
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { failures++; console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const outside = [];
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => { outside.push(rt.request().url()); rt.abort(); });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage(), errors = [], dialogs = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); });
        const J = (fn, arg) => page.evaluate(fn, arg);
        const store = () => J(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux') || 'null'));
        const cell = i => `[data-atn-board] [data-i="${i}"]`;
        const toSetup = async () => {
            await J(async () => { await window.LCNDA_APP.setModule('jeu'); });
            await page.waitForSelector('select[name="variant"]'); await page.selectOption('select[name="variant"]', 'cartons'); await page.waitForSelector('.jf-cartons #jf-setup-form');
        };
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_LAZY?.load('jeux') && window.LCNDA_APP?.state?.csrf && window.LCNDA_JEUX_FAMILLE?.KEYS?.includes('cartons') && window.LCNDA_ATELIER_NIVEAUX, null, {timeout: 30000});
        await J(() => { document.documentElement.classList.add('a11y-calm'); localStorage.removeItem('genealogie-cartons-mes-niveaux'); });
        await toSetup();

        await t('les deux entrées sur l’accueil du jeu : 🛠 Atelier de niveaux et 📂 Mes niveaux', async () => {
            assert.match(await page.textContent('[data-atn-open="atelier"]'), /Atelier de niveaux/); assert.match(await page.textContent('[data-atn-open="mes"]'), /Mes niveaux/);
            await page.click('[data-atn-open="atelier"]'); await page.waitForSelector('[data-atn-board]');
            assert.equal(await page.$$eval('[data-atn-board] .atn-c', l => l.length), 63, 'une salle de 9 × 7 pour commencer');
            for (const p of [1, 2, 3]) assert.ok(await page.$(`[data-atn-part="${p}"]`));
            for (const k of ['pen', 'erase', 'rect', 'fill', 'pan']) assert.ok(await page.$(`[data-atn-tool="${k}"]`), k);
            for (const k of ['undo', 'redo', 'rot', 'mir', 'size', 'rand']) assert.ok(await page.$(`[data-atn-do="${k}"]`), k);
        });
        await t('dessiner à la souris : un carton, un emplacement ; les vérifications en direct ; une erreur entoure la case et bloque ▶', async () => {
            await page.click('[data-atn-el="carton"]'); await page.click(cell(1 * 9 + 1)); // dans un coin : coincé
            await page.waitForFunction(() => document.querySelector('[data-atn-checks]')?.textContent.includes('Il faut'));
            await page.click('[data-atn-el="but"]'); await page.click(cell(3 * 9 + 6));
            await page.waitForFunction(() => /coincé/.test(document.querySelector('[data-atn-checks]').textContent));
            assert.ok(await page.$(`${cell(10)}.is-bad`), 'la case entourée'); assert.equal(await page.getAttribute('[data-atn-do="play"]', 'disabled'), '');
            await page.click('[data-atn-tool="erase"]'); await page.click(cell(10));
            await page.click('[data-atn-el="carton"]'); await page.click(cell(3 * 9 + 5));
            await page.waitForFunction(() => /Autant de cartons/.test(document.querySelector('[data-atn-checks]').textContent));
            const txt = await page.textContent('[data-atn-checks]'); assert.match(txt, /Un archiviste/); assert.match(txt, /fermée/); assert.match(txt, /Pas encore fini par toi/); assert.doesNotMatch(txt, /✗/);
            assert.equal(await page.getAttribute('[data-atn-do="play"]', 'disabled'), null);
            await page.fill('[data-atn-name]', 'Le grenier de VALOMBRE'); await page.waitForTimeout(400);
            const s = await store(); assert.equal(s.list.length, 1); assert.equal(s.list[0].name, 'Le grenier de VALOMBRE'); assert.equal(s.list[0].ver, null);
            // ↶ ↷ et le clavier
            await page.click('[data-atn-do="undo"]'); assert.equal((await store()).list[0].o[32], ' '); await page.click('[data-atn-do="redo"]'); assert.equal((await store()).list[0].o[32], '$');
            await page.focus('[data-atn-board]'); await page.click('[data-atn-el="mur"]'); await page.focus('[data-atn-board]');
            await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); // depuis (3,5), le dernier clic : (1,5) devient un mur
            assert.equal((await store()).list[0].d[1 * 9 + 5], '#'); await page.keyboard.press('Delete'); assert.equal((await store()).list[0].d[1 * 9 + 5], ' ');
        });
        await t('▶ Le jouer moi-même (l’écran de la partie 1) jusqu’au bout → « ✓ Vérifié par toi, en 1 poussées » ; une modification l’efface', async () => {
            await page.click('[data-atn-do="play"]'); await page.waitForSelector('.jso-board');
            assert.equal(await page.$('[data-jso-lv]'), null, 'pas de liste de niveaux'); assert.ok(await page.$('[data-jso-back]'));
            await page.focus('.jso-board'); await page.keyboard.press('ArrowRight');
            await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list[0].ver);
            const s = await store(); assert.equal(s.list[0].ver.by, 'moi'); assert.equal(s.list[0].ver.n, 1); assert.equal(s.list[0].ver.sol, 'r'); assert.deepEqual(s.list[0].recs.map(x => x.v), [1]);
            const rec = await J(() => JSON.parse(localStorage.getItem('genealogie-jeux-plateau-records') || '{}').cartons); assert.ok(Object.keys(rec).some(k => k.startsWith('u:')), 'record du jeu');
            await page.click('[data-jso-back]'); await page.waitForSelector('[data-atn-board]');
            assert.match(await page.textContent('[data-atn-checks]'), /Vérifié par toi, en 1 poussée(?!s)/); assert.match(await page.textContent('[data-atn-proof]'), /⭐/);
            await page.click('[data-atn-el="mur"]'); await page.click(cell(1 * 9 + 1));
            await page.waitForFunction(() => /Pas encore fini par toi/.test(document.querySelector('[data-atn-checks]').textContent));
            assert.equal((await store()).list[0].ver, null);
            await page.click('[data-atn-do="undo"]'); await page.click('[data-atn-do="play"]'); await page.waitForSelector('.jso-board');
            await page.focus('.jso-board'); await page.keyboard.press('ArrowRight'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list[0].ver);
            await page.click('[data-jso-back]'); await page.waitForSelector('[data-atn-board]');
        });
        await t('🔍 Chercher une solution (dans un Worker) → « Solution trouvée en 1 poussées », voir pas à pas', async () => {
            const workers = []; page.on('worker', w => workers.push(w.url()));
            await page.click('[data-atn-do="solve"]');
            await page.waitForFunction(() => /Solution trouvée/.test(document.querySelector('[data-atn-proof]').textContent), null, {timeout: 20000});
            assert.ok(workers.some(u => /atelier-niveaux-calcul/.test(u)), 'un Worker');
            await page.click('[data-atn-do="steps"]'); assert.match(await page.textContent('[data-atn-steps]'), /0 sur 1/);
            await page.click('[data-atn-st="1"]'); assert.match(await page.textContent('[data-atn-steps]'), /1 sur 1/);
            await page.click('[data-atn-st="close"]'); assert.equal(await page.isVisible('[data-atn-steps]'), false);
        });
        await t('🔍 sur une salle impossible : « Impossible (prouvé) » ; ⏹ Arrêter sur une grande salle', async () => {
            // une seconde salle : carton contre un mur, emplacement au milieu → impossible (pas coincé dans un coin)
            await page.click('[data-atn-do="new"]'); await page.waitForSelector('[data-atn-board]');
            await page.click('[data-atn-el="carton"]'); await page.click(cell(1 * 9 + 3)); await page.click('[data-atn-el="but"]'); await page.click(cell(3 * 9 + 2));
            await page.waitForFunction(() => /Autant de cartons/.test(document.querySelector('[data-atn-checks]').textContent));
            const coin = await page.textContent('[data-atn-checks]');
            if (/coincé/.test(coin)) { assert.equal(await page.getAttribute('[data-atn-do="solve"]', 'disabled'), ''); }
            else { await page.click('[data-atn-do="solve"]'); await page.waitForFunction(() => /Impossible \(prouvé\)/.test(document.querySelector('[data-atn-proof]').textContent), null, {timeout: 20000}); }
            await page.fill('[data-atn-w]', '25'); await page.fill('[data-atn-h]', '25'); await page.click('[data-atn-do="size"]');
            assert.equal(await page.$$eval('[data-atn-board] .atn-c', l => l.length), 625);
            await page.click('[data-atn-do="rand"]'); await page.click('[data-atn-el="carton"]');
            const free = await page.$$eval('[data-atn-board] .atn-c', l => l.filter(c => !c.classList.contains('is-wall') && !c.classList.contains('has-o')).map(c => Number(c.dataset.i)));
            await page.click(cell(free[3])); await page.click(cell(free[9])); await page.click('[data-atn-el="but"]'); await page.click(cell(free[20])); await page.click(cell(free[30]));
            const blocked = await page.getAttribute('[data-atn-do="solve"]', 'disabled');
            if (blocked === null) { // la recherche peut finir toute seule avant le clic : le bouton est cliqué dans la page, sans l'attendre
                const stopped = await J(() => { document.querySelector('[data-atn-do="solve"]').click(); const b = document.querySelector('[data-atn-do="stop"]'); b?.click(); return !!b; });
                assert.ok(stopped, '⏹ Arrêter est là dès le départ de la recherche'); assert.match(await page.textContent('[data-atn-proof]'), /arrêtée|trouvée|Impossible|Pas trouvé/); }
            // 🗑 cette salle de travail (↶ Annuler testé plus bas)
        });
        await t('390 px : rien ne déborde (atelier, grille 25 × 25 défile dans son cadre) ; sombre lisible', async () => {
            await page.setViewportSize({width: 390, height: 844}); await page.waitForTimeout(200);
            assert.ok(await J(() => document.documentElement.scrollWidth <= 391), 'pas de défilement de la page');
            const sc = await J(() => { const s = document.querySelector('[data-atn-scroll]'); return {sw: s.scrollWidth, cw: s.clientWidth, r: s.getBoundingClientRect().right}; });
            assert.ok(sc.sw > sc.cw && sc.r <= 391, JSON.stringify(sc));
            await J(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const bg = await J(() => getComputedStyle(document.querySelector('.atn-card')).backgroundColor); assert.equal(bg, 'rgb(27, 27, 27)');
            await J(() => document.documentElement.removeAttribute('data-theme')); await page.setViewportSize({width: 1440, height: 950});
        });
        let code = '';
        await t('📂 Mes niveaux : nom, partie, ⭐, vérifié / brouillon, record famille ; 📤 seulement pour le vérifié ; 🗑 avec ↶ Annuler', async () => {
            await page.click('[data-atn-go="mes"]'); await page.waitForSelector('.atn-list');
            const rows = await page.$$('.atn-row'); assert.equal(rows.length, 2);
            const txt = await page.textContent('.atn-list'); assert.match(txt, /Le grenier de VALOMBRE/); assert.match(txt, /✓ vérifié/); assert.match(txt, /brouillon/); assert.match(txt, /record famille/);
            const ver = await page.$('.atn-row:has-text("VALOMBRE")'); assert.ok(await ver.$('[data-atn-r="share"]'));
            const draft = await page.$('.atn-row:has-text("brouillon")'); assert.equal(await draft.$('[data-atn-r="share"]'), null);
            await draft.$eval('[data-atn-r="del"]', b => b.click());
            await page.waitForSelector('.toast, [role="status"]'); assert.equal((await store()).list.length, 1);
            await page.click('text=↶ Annuler'); await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list.length === 2);
            await page.waitForSelector('.atn-row:has-text("brouillon")'); await page.$eval('.atn-row:has-text("brouillon") [data-atn-r="del"]', b => b.click());
            assert.equal((await store()).list.length, 1);
            await page.click('.atn-row:has-text("VALOMBRE") [data-atn-r="share"]'); await page.waitForSelector('[data-atn-share]');
            code = await page.inputValue('[data-atn-codeout]'); assert.match(code, /^PC1-9x7-/);
            const sh = await page.textContent('[data-atn-share]'); for (const w of ['Un code à copier', 'Un QR code', 'Partage famille', 'Un fichier « niveaux »', 'Imprimer']) assert.ok(sh.includes(w), w);
            assert.equal((sh.match(/✓ [^·]+ · ✗/g) || []).length, 5, 'une ligne ✓ · ✗ par option');
            assert.ok(await page.$('[data-atn-share] .atn-qr svg'));
        });
        await t('▦ le QR code se relit avec le lecteur de l’app (📷 Lire un QR) et rend le même code', async () => {
            const back = await J(async () => {
                const svg = document.querySelector('[data-atn-share] .atn-qr svg').outerHTML, img = new Image();
                await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
                const cv = document.createElement('canvas'); cv.width = cv.height = 800; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 800, 800); cx.drawImage(img, 40, 40, 720, 720);
                const r = await window.LCNDA_EXT.outilsB.readCodes(cv, 800, 800); return r[0]?.text || '';
            });
            assert.equal(back, code);
        });
        await t('⤓ le fichier « niveaux » (avec les records), 🖨 imprimer par la fenêtre d’impression de l’app', async () => {
            const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-atn-s="file"]')]);
            assert.match(dl.suggestedFilename(), /\.niveaux\.json$/); const p = await dl.path(); const f = JSON.parse(fs.readFileSync(p, 'utf8'));
            assert.equal(f.format, 'lcnda-niveaux'); assert.equal(f.levels.length, 1); assert.equal(f.levels[0].code, code); assert.equal(f.levels[0].recs.length, 1);
            fs.copyFileSync(p, path.join(dir, 'recu.niveaux.json'));
            const printed = await J(() => new Promise(res => { const o = window.LCNDA_UI.printDocument; window.LCNDA_UI.printDocument = (doc, opt) => { window.LCNDA_UI.printDocument = o; res({doc, title: opt.title}); }; document.querySelector('[data-atn-s="print"]').click(); }));
            assert.match(printed.doc, /<table>/); assert.match(printed.doc, /VALOMBRE/); assert.ok(printed.doc.includes(code));
        });
        await t('⤒ Ajouter un niveau reçu : le code collé (après suppression) → « vérifié par son auteur » ; un code abîmé est refusé, dit pourquoi', async () => {
            await page.$eval('.atn-row:has-text("VALOMBRE") [data-atn-r="del"]', b => b.click()); assert.equal((await store()).list.length, 0);
            await page.click('[data-atn-m="import"]'); await page.waitForSelector('[data-atn-code]');
            await page.fill('[data-atn-code]', code.slice(0, -2) + 'zz'); await page.click('[data-atn-m="addcode"]');
            assert.match(await page.textContent('[data-atn-impres]'), /Refusé : .*abîmé/); assert.equal((await store()).list.length, 0);
            await page.fill('[data-atn-code]', code.slice(0, 30) + '\n' + code.slice(30)); await page.click('[data-atn-m="addcode"]');
            assert.match(await page.textContent('[data-atn-impres]'), /Ajouté : « Le grenier de VALOMBRE »/);
            const s = await store(); assert.equal(s.list.length, 1); assert.equal(s.list[0].ver.by, 'auteur'); assert.match(await page.textContent('.atn-list'), /vérifié par son auteur/);
            await page.click('.atn-row [data-atn-r="play"]'); await page.waitForSelector('.jso-board'); await page.focus('.jso-board'); await page.keyboard.press('ArrowRight');
            await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list[0].ver.by === 'moi');
            await page.click('[data-jso-back]'); await page.waitForSelector('.atn-list');
        });
        await t('⤒ le fichier « niveaux » déposé : déjà là → records gardés ; après suppression → ajouté', async () => {
            if (!(await page.$('[data-atn-drop]'))) await page.click('[data-atn-m="import"]');
            await page.waitForSelector('[data-atn-drop] input[type=file]', {state: 'attached'});
            await page.setInputFiles('[data-atn-drop] input[type=file]', path.join(dir, 'recu.niveaux.json'));
            await page.waitForFunction(() => /Déjà dans Mes niveaux/.test(document.querySelector('[data-atn-impres]')?.textContent || ''));
            await page.$eval('.atn-row [data-atn-r="del"]', b => b.click()); assert.equal((await store()).list.length, 0);
            if (!(await page.$('[data-atn-drop] input[type=file]'))) await page.click('[data-atn-m="import"]');
            await page.setInputFiles('[data-atn-drop] input[type=file]', path.join(dir, 'recu.niveaux.json'));
            await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list.length === 1);
            assert.equal((await store()).list[0].recs.length, 1, 'le record de la famille arrive avec le fichier');
        });
        await t('📷 Lire un QR code depuis « Ajouter » : le lecteur de l’app a un bouton « Ajouter ce niveau »', async () => {
            await page.$eval('.atn-row [data-atn-r="del"]', b => b.click());
            if (!(await page.$('[data-atn-m="scan"]'))) await page.click('[data-atn-m="import"]');
            const png = await J(async c => {
                const s = window.LCNDA_EXT.qr.svg(c, {ecc: 'L', maxVersion: 40}).svg, img = new Image();
                await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s); });
                const cv = document.createElement('canvas'); cv.width = cv.height = 800; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 800, 800); cx.drawImage(img, 40, 40, 720, 720);
                return cv.toDataURL('image/png').split(',')[1];
            }, code);
            fs.writeFileSync(path.join(dir, 'qr.png'), Buffer.from(png, 'base64'));
            await page.click('[data-atn-m="scan"]'); await page.waitForSelector('dialog[open] [data-ob-drop] input[type=file]', {state: 'attached'});
            await page.setInputFiles('dialog[open] [data-ob-drop] input[type=file]', path.join(dir, 'qr.png'));
            await page.waitForSelector('dialog[open] [data-r="use"]'); await page.click('dialog[open] [data-r="use"]');
            await page.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list.length === 1);
        });
        await t('parties 2 et 3 : un niveau dessiné se joue dans l’écran de sa partie et se vérifie', async () => {
            for (const [p, el, sol] of [[2, 'cotes', 'ArrowRight'], [3, 'carton', 'ArrowRight']]) {
                await page.click('[data-atn-go="atelier"]'); await page.waitForSelector('[data-atn-board]'); await page.click('[data-atn-do="new"]'); await page.waitForSelector('[data-atn-board]');
                await page.click(`[data-atn-part="${p}"]`); await page.click(`[data-atn-el="${el}"]`); await page.click(cell(3 * 9 + 5));
                await page.click(`[data-atn-el="${p === 2 ? 'butcote' : 'but'}"]`); await page.click(cell(3 * 9 + 6));
                await page.waitForFunction(() => !/✗/.test(document.querySelector('[data-atn-checks]').textContent));
                await page.click('[data-atn-do="play"]'); await page.waitForSelector(p === 2 ? '.c2-board' : '.c3-board');
                assert.equal(await page.$(p === 2 ? '[data-c2-next]' : '[data-c3-next]'), null);
                await page.focus(p === 2 ? '.c2-board' : '.c3-board'); await page.keyboard.press(sol);
                await page.waitForFunction(n => JSON.parse(localStorage.getItem('genealogie-cartons-mes-niveaux')).list.find(l => l.part === n)?.ver, p);
                await page.click(p === 2 ? '[data-c2-back]' : '[data-c3-back]'); await page.waitForSelector('[data-atn-board]');
                assert.match(await page.textContent('[data-atn-checks]'), /Vérifié par toi/);
            }
        });
        await t('📅 Cartons aux années des ancêtres : années de naissance des ancêtres décédés seulement, jamais d’un vivant', async () => {
            await page.click('[data-atn-do="new"]'); await page.waitForSelector('[data-atn-board]'); await page.click('[data-atn-part="3"]');
            await page.click('[data-atn-el="date"]'); await page.click(`[data-atn-var="J"]`); await page.click(cell(2 * 9 + 3));
            await page.click(`[data-atn-var="K"]`); await page.click(cell(4 * 9 + 3));
            await page.click('[data-atn-do="anc"]');
            await page.waitForSelector('.atn-anc', {timeout: 5000}).catch(async () => { throw new Error('pas d’années : ' + await J(() => [...document.querySelectorAll('.toast, [role=alert], [role=status]')].map(x => x.textContent).join(' | ') + ' / ' + JSON.stringify(window.LCNDA_ATELIER_NIVEAUX._state().ed.g.o.join('')))); });
            const ans = await J(() => window.LCNDA_ATELIER_NIVEAUX._state().ed.g.x.ans);
            assert.ok(ans[0] < ans[1]); for (const y of ans.slice(0, 2)) assert.ok([1851, 1878, 1902].includes(y), String(y));
            assert.ok(!ans.includes(1990)); assert.doesNotMatch(await page.textContent('.atn-anc'), /VALOMBRE/);
        });
        await t('aucune fenêtre confirm / prompt / alert, aucune requête vers l’extérieur, aucune erreur JavaScript', async () => {
            // (les tuiles de la carte de l'accueil, tile.openstreetmap.org, sont demandées par l'accueil avant l'atelier, et bloquées ici)
            assert.deepEqual(dialogs, []); assert.deepEqual(outside.filter(u => !/^https:\/\/tile\.openstreetmap\.org\//.test(u)), []); assert.deepEqual(errors, []);
        });
        await t('kiosque : en lecture seule (on joue, on ne modifie rien)', async () => {
            const before = JSON.stringify(await store());
            await J(() => document.body.classList.add('is-kiosk'));
            await toSetup(); await page.click('[data-atn-open="atelier"]'); await page.waitForSelector('.atn-mes');
            assert.ok(await page.$('.atn-ro')); assert.equal(await page.$('[data-atn-go="atelier"]'), null); assert.equal(await page.$('[data-atn-r="edit"]'), null); assert.equal(await page.$('[data-atn-r="del"]'), null); assert.equal(await page.$('[data-atn-m="import"]'), null);
            await page.click('.atn-row [data-atn-r="play"]'); await page.waitForSelector('.jso-board, .c2-board, .c3-board');
            assert.equal(JSON.stringify(await store()), before);
            await J(() => document.body.classList.remove('is-kiosk'));
        });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
}

(async () => {
    await nodePart();
    if (!process.env.NO_BROWSER) await browserPart();
    console.log(failures ? `\n✗ ${failures} test(s) en échec` : '\n✓ tout est bon');
    process.exit(failures ? 1 : 0);
})();
