'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ☢ Le bunker, extension B : 🎉 fêtes du calendrier, 📡 morse, 🏪 prix du marché, 🕊️ lettres par pigeon, 📜 scénarios 1693 / 1832 / 1879 / 1930, 📅 défi du jour.
 *     node tests/test-bunker-plusB.js        (SHOTS=dossier pour les captures)
 * 1. Node : le moteur de l'extension (heritage-bunker-plusB-moteur.js) ; options éteintes, la partie est exactement la même qu'avant ;
 *    une vieille partie sans g.bkb se charge ; un fichier piégé ne casse rien.
 * 2. Navigateur (Playwright, sinon sauté) : accueil (cases, défi), partie de 1832 avec les ancêtres qui vivaient à la date (ni vivant ni fiche
 *    confidentielle), panneau ✨, fête, morse, pigeons, prix, réglages, défi du jour (record sur cet ordinateur), anglais, consultation, 390 px sombre, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

let failures = 0, count = 0;
async function t(name, fn) { try { await fn(); count++; console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 8).join('\n    ')); } }
const ENG = path.join(__dirname, '../assets/js/heritage-bunker-moteur.js'), EXT = path.join(__dirname, '../assets/js/heritage-bunker-plusB-moteur.js');
/** un moteur tout neuf (avec ou sans l'extension) */
function fresh(withExt = true) { global.window = {}; delete require.cache[require.resolve(ENG)]; delete require.cache[require.resolve(EXT)]; require(ENG); if (withExt) require(EXT); return global.window.LCNDA_BUNKER; }
const ALL = {meteo: true, fetes: true, morse: true, marche: true, pigeons: true};
const team = {me: {name: 'Jean MAZAUD', pid: 1}, team: [{name: 'Marie LACOMBE', pid: 2}, {name: 'Paul DURAND', pid: 3}], city: {name: 'Valombre', size: 'moyenne'}};

(async () => {
    console.log('Moteur (Node)');
    await t('options éteintes : la partie est exactement la même avec ou sans l’extension (son hasard est à part)', () => {
        const run = ext => { const B = fresh(ext), g = B.newGame({seed: 99, ...team, opt: {meteo: true, missions: true}}); B.run(g, 1440 * 6); const strip = o => { delete o.bkb; delete o.opt; return o; }, o = strip(JSON.parse(JSON.stringify(g))); o.mornings = o.mornings.map(m => ({...m, snap: JSON.stringify(strip(JSON.parse(m.snap)))})); return JSON.stringify(o); };
        assert.equal(run(true), run(false));
    });
    let B = fresh(), X = B.plusB;
    await t('⚙️ quatre options en plus (réglages), éteintes dans une vieille partie', () => {
        ['fetes', 'morse', 'marche', 'pigeons'].forEach(k => assert.ok(B.OPT_KEYS.includes(k), k));
        const g = B.newGame({seed: 4, ...team, opt: ALL}); const o = JSON.parse(JSON.stringify(g)); delete o.bkb; delete o.opt.fetes;
        const h = B.check(o); B.run(h, 120); assert.equal(h.opt.fetes, false); assert.ok(h.bkb && /^\d{4}-\d\d-\d\d$/.test(h.bkb.cal0), 'g.bkb reçu');
    });
    await t('💾 un fichier piégé ne casse rien (« toString », « __proto__ », nombres fous)', () => {
        const g = B.newGame({seed: 4, ...team, opt: ALL});
        g.bkb = {rng: 'x', cal0: 'nope', fete: {k: 'toString'}, morse: {w: 'constructor'}, pig: {n: 1e9, out: [{g: '__proto__', k: 'toString', t: 1}], inbox: 'x'}, mkt: {short: {r: 'toString'}, trend: {eau: {f: 1e9, why: ['valueOf', 'hiver']}}}};
        const h = B.check(JSON.parse(JSON.stringify(g))); B.run(h, 60);
        assert.equal(h.bkb.fete, null); assert.equal(h.bkb.morse, null); assert.ok(h.bkb.pig.n <= X.PIG_MAX); assert.deepEqual(h.bkb.pig.out, []); assert.equal(h.bkb.mkt.short, null);
    });
    await t('🎉 les fêtes tombent à leur date, selon l’époque (14 Juillet après 1880, fête de la musique après 1982, carnaval avant Pâques)', () => {
        assert.deepEqual(X.easter(2026), [4, 5]); assert.deepEqual(X.easter(1832), [4, 22]);
        const D = (y, m, d) => new Date(Date.UTC(2000, m - 1, d)) && (() => { const x = new Date(Date.UTC(2000, m - 1, d)); x.setUTCFullYear(y); return x; })();
        assert.equal(X.feteOn(D(2026, 2, 17))?.[0], 'carnaval'); assert.equal(X.feteOn(D(2026, 7, 14))?.[0], 'juillet'); assert.equal(X.feteOn(D(1870, 7, 14)), null);
        assert.equal(X.feteOn(D(2026, 6, 21))?.[0], 'musique'); assert.equal(X.feteOn(D(1910, 6, 21)), null); assert.equal(X.feteOn(D(1910, 6, 23))?.[0], 'feux'); assert.equal(X.feteOn(D(1709, 1, 1))?.[0], 'nouvelan');
        assert.ok(!X.FETES.some(f => /saint|noël|pâques|toussaint|ascension|travail|armistice/i.test(`${f[2]} ${f[3]}`)), 'rien de religieux ni de politique');
    });
    await t('🎉 fêter : le jour même, des vivres en moins, le moral en plus, une seule fois', () => {
        const g = B.newGame({seed: 5, ...team, opt: ALL, cal0: '2026-07-13'});
        assert.equal(X.feteToday(g), null); assert.equal(X.celebrate(g).ok, false);
        const nx = X.fetesNext(g)[0]; assert.equal(nx.f[0], 'juillet'); assert.equal(nx.in, 1); assert.equal(nx.date, '14 juillet');
        B.run(g, 1440); assert.ok(g.log.some(l => /Aujourd’hui, 14 juillet : Le 14 Juillet/.test(l.txt)));
        g.res.nourriture = 20; g.people.forEach(p => { p.mood = 40; p.where = 'base'; });
        const r = X.celebrate(g); assert.ok(r.ok, r.err); assert.equal(g.res.nourriture, 20 - X.feteCost(g, X.FETES.find(f => f[0] === 'juillet')).nourriture);
        assert.ok(g.people.every(p => p.mood >= 40 + X.FETE_MOOD - 0.01)); assert.equal(X.celebrate(g).ok, false, 'une seule fois'); assert.equal(g.bkb.fetes, 1);
        const off = B.newGame({seed: 5, ...team, opt: {}, cal0: '2026-07-13'}); B.run(off, 1440); assert.ok(!off.log.some(l => /14 Juillet/.test(l.txt)), 'option éteinte : rien');
    });
    await t('📡 morse : la table, coder, décoder (3 essais), une aide ; selon l’époque (pas avant 1850, pas pendant le siège)', () => {
        assert.equal(X.encode('SOS'), '... --- ...'); assert.equal(X.encode('Eau'), '. .- ..-'); assert.equal(X.normCode(' ·· — /'), '.. -');
        const g = B.newGame({seed: 6, ...team, opt: ALL}); assert.equal(X.morseOk(g), true);
        g.bkb.morse = {w: 'EAU', d: 1, until: g.t + 600, tries: 0};
        assert.equal(X.decode(g, 'feu').ok, false); assert.equal(g.bkb.morse.tries, 1);
        const r = X.decode(g, 'eau'); assert.ok(r.ok, r.err); assert.equal(g.bkb.morse, null); assert.equal(g.bkb.mok, 1); assert.ok(g.log.some(l => /Message décodé : « EAU »/.test(l.txt)));
        g.bkb.morse = {w: 'PLAN', d: 1, until: g.t + 600, tries: 0}; ['a', 'b', 'c'].forEach(w => X.decode(g, w)); assert.equal(g.bkb.morse, null, 'trois essais, puis perdu');
        assert.match(X.morseSend(g, 'SOS', '... --- ..').err, /brouillé/);
        const s = X.morseSend(g, 'SOS', '...  ---  ...'); assert.ok(s.ok, s.err); assert.match(X.morseSend(g, 'EAU', '. .- ..-').err, /Un seul appel par jour/);
        let n = 0; for (let i = 0; i < 6; i++) { B.run(g, 1440); if (g.log.some(l => /Un message en morse à la radio/.test(l.txt))) n++; } assert.ok(n >= 1, 'des messages arrivent certains matins');
        const old = B.newGame({seed: 6, scen: 'h1693', want: 2, opt: ALL}); assert.equal(X.morseOk(old), false); assert.match(X.morseWhy(old), /1850/);
        const siege = B.newGame({seed: 6, scen: 'h1870', want: 2, opt: ALL}); assert.equal(X.morseOk(siege), false); assert.match(X.morseWhy(siege), /siège/);
        const hiver = B.newGame({seed: 6, scen: 'h1879', want: 2, opt: ALL}); assert.equal(X.morseOk(hiver), true, '1879 : le télégraphe'); assert.equal(X.morseVia(hiver), 'telegraphe');
    });
    await t('🕊️ pigeons : il faut le pigeonnier ; une lettre part, revient avec une réponse (ou se perd) ; des lettres arrivent', () => {
        const g = B.newGame({seed: 7, ...team, opt: ALL}); const gid = g.groups.find(x => !B.hostile(x)).id;
        assert.match(X.sendLetter(g, gid, 'nouvelles').err, /pigeonnier/);
        g.floors[0].slots[3] = 'pigeonnier'; B.run(g, 20); assert.equal(g.bkb.pig.n, 4);
        assert.ok(X.sendLetter(g, gid, 'nouvelles').ok); assert.equal(g.bkb.pig.n, 3); assert.match(X.sendLetter(g, gid, 'paix').err, /déjà en route/);
        g.bkb.pig.out[0].lost = false; B.run(g, 1440);
        assert.equal(g.bkb.pig.out.length, 0); assert.ok(g.bkb.pig.inbox.length >= 1); assert.ok(g.log.some(l => /Le pigeon revient de chez/.test(l.txt)));
        const other = g.groups.find(x => x.id !== gid); X.sendLetter(g, other.id, 'paix'); g.bkb.pig.out[0].lost = true; const before = g.bkb.pig.n; B.run(g, 1440);
        assert.ok(g.log.some(l => /n’est jamais revenu/.test(l.txt))); assert.ok(g.bkb.pig.n <= before + 1);
        B.run(g, 1440 * 8); assert.ok(g.log.some(l => /se pose au pigeonnier|Un jeune pigeon/.test(l.txt)), 'des lettres et des petits');
        const off = B.newGame({seed: 7, ...team, opt: {}}); off.floors[0].slots[3] = 'pigeonnier'; assert.match(X.sendLetter(off, off.groups[0].id, 'aide').err, /désactivées/);
    });
    await t('🏪 marché : les prix suivent la saison, les pénuries, la réputation (prix d’ami) ; pas en double avec marketDay', () => {
        const g = B.newGame({seed: 8, ...team, opt: ALL, season0: 3});
        assert.equal(g.bkb.mkt.d, g.market.d); assert.ok(g.bkb.mkt.trend.bois?.f > 1, 'le bois cher en hiver'); assert.ok(g.market.offers.length >= 3);
        assert.ok(X.marketTrend(g).some(x => x.r === 'bois' && x.why.some(w => w[0] === '❄️')));
        const grp = g.groups.find(x => !B.hostile(x)); grp.rep = 80;
        g.market.d = 0; B.marketDay(g); g.market.offers.forEach(o => { o.g = grp.id; }); const raw = g.market.offers.map(o => o.want.n);
        X.adjustMarket(g); g.market.offers.forEach((o, i) => { if (X.priceK(g, o.give.r).f === 1 && X.priceK(g, o.want.r).f === 1) assert.ok(o.want.n <= raw[i], 'prix d’ami'); });
        const n = g.market.offers.map(o => o.want.n); X.adjustMarket(g); assert.deepEqual(g.market.offers.map(o => o.want.n), n, 'une seule fois par marché');
        const p = B.newGame({seed: 8, ...team, opt: ALL, scen: 'penurie'}); assert.ok(X.priceK(p, 'nourriture').f >= 1.5);
    });
    await t('📜 quatre scénarios de plus : date, époque, ancêtres qui vivaient à la date (jamais un vivant ni une fiche confidentielle), règles', () => {
        ['h1693', 'h1832', 'h1879', 'h1930'].forEach(k => { assert.ok(B.SCENARIOS[k] && B.HIST[k] && B.SCEN_GOAL[k], k); assert.ok(B.ACH.some(a => a[0] === 'scen_' + k)); });
        const hk = Object.keys(B.SCENARIOS).filter(k => B.HIST[k]); assert.deepEqual(hk, [...hk].sort((a, b) => B.HIST[a].date[0] - B.HIST[b].date[0]), 'rangés par date');
        const people = [{id: 1, name: 'Jean MAZAUD', by: 1790, dy: 1850, bplace: 9}, {id: 2, name: 'Vivant LACOMBE', by: 1800, living: true}, {id: 3, name: 'Cachée DURAND', by: 1800, dy: 1860, priv: true}, {id: 4, name: 'Trop Jeune', by: 1840, dy: 1900}];
        const P = B.histPool('h1832', people, {9: {name: 'Paris, Seine'}}); assert.deepEqual(P.all.map(p => p.name), ['Jean MAZAUD']); assert.equal(P.local, 1);
        const g = B.newGame({seed: 3, scen: 'h1832', me: P.all[0], want: 3, opt: ALL});
        assert.equal(B.dateOf(g), '1er avril 1832'); assert.equal(g.people[0].name, 'Jean MAZAUD'); assert.ok(!g.floors[0].slots.includes('radio')); assert.equal(g.power, false);
        let sick = 0; for (let i = 0; i < 12; i++) { B.run(g, 1440); g.people.forEach(p => { if (p.ill) sick++; p.hp = 100; p.ill = null; Object.keys(p.needs).forEach(k => { p.needs[k] = 90; }); }); } assert.ok(sick > 0, 'le choléra entre dans l’abri');
        const w = B.newGame({seed: 3, scen: 'h1879', want: 2, opt: ALL}); B.run(w, 1440 * 15); assert.equal(B.seasonOf(w), 'hiver', 'l’hiver ne finit pas avant la victoire'); assert.match(B.dateOf(w), /décembre 1879/);
        const f = B.newGame({seed: 3, scen: 'h1930', want: 2, opt: ALL, city: {name: B.HIST.h1930.city}}); assert.ok(f.plans.includes('barque')); assert.ok(f.res.eausale >= 20); assert.equal(f.city.name, 'Moissac'); assert.ok(f.floors[0].slots.includes('radio'));
        const fam = B.newGame({seed: 3, scen: 'h1693', want: 2, opt: ALL}), cl = B.newGame({seed: 3, scen: 'h1709', want: 2, opt: ALL});
        assert.ok(fam.res.nourriture < cl.res.nourriture / 0.8, 'la famine : peu de vivres'); assert.equal(B.dateOf(fam), '1er mars 1694');
        assert.ok(X.SRC.h1693.startsWith('https://fr.wikipedia.org/') && X.SRC.h1930.startsWith('https://fr.wikipedia.org/'));
    });
    await t('📅 défi du jour : la même graine et le même scénario pour une date ; la partie le sait', () => {
        const a = X.defiOf('2026-12-11'), b = X.defiOf('2026-12-11'), c = X.defiOf('2026-12-12');
        assert.deepEqual(a, b); assert.notEqual(a.seed, c.seed); assert.ok(X.DEFI_SCEN.includes(a.scen)); assert.equal(X.defiOf('nimporte').date, X.today());
        const g1 = B.newGame({seed: a.seed, defi: a.date, scen: a.scen, ...team, opt: ALL}), g2 = B.newGame({seed: a.seed, defi: a.date, scen: a.scen, ...team, opt: ALL});
        assert.equal(g1.bkb.defi, '2026-12-11'); assert.equal(g1.bkb.cal0, '2026-12-11'); assert.deepEqual(g1.city.places.map(p => p.name), g2.city.places.map(p => p.name), 'même ville');
        B.run(g1, 1440 * 2); assert.deepEqual(X.defiScore(g1).days, 2);
    });

    /* ═════ 2. Navigateur ═════ */
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { pw = null; } }
    if (!pw) { console.log('  (Playwright absent : partie navigateur sautée)'); finish(); return; }
    const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-bunkerB-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    // 4 Parisiens qui vivaient en 1832, un vivant et une fiche confidentielle de la même époque (jamais dans le jeu)
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
$tag = function ($t) use ($p) { $s = $p->prepare('SELECT id FROM event_types WHERE gedcom_tag=? LIMIT 1'); $s->execute([$t]); $id = (int) $s->fetchColumn();
    if (!$id) { $p->prepare('INSERT INTO event_types(name, gedcom_tag) VALUES(?, ?)')->execute([$t, $t]); $id = (int) $p->lastInsertId(); } return $id; };
$place = function ($n) use ($p) { $s = $p->prepare('SELECT id FROM places WHERE name=?'); $s->execute([$n]); $id = (int) $s->fetchColumn(); if (!$id) { $p->prepare('INSERT INTO places(name) VALUES(?)')->execute([$n]); $id = (int) $p->lastInsertId(); } return $id; };
$add = function ($first, $last, $g, $by, $dy, $town, $status = 'deceased', $priv = 0) use ($p, $tag, $place) {
    $p->prepare("INSERT INTO persons(first_name,last_name,gender,occupation,living_status,is_private) VALUES(?,?,?,?,?,?)")->execute([$first, $last, $g, 'tisserand', $status, $priv]);
    $id = (int) $p->lastInsertId();
    $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('BIRT'), (string) $by, $by, $place($town)]);
    if ($dy) { $p->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id) VALUES(?,?,?,?,?,?)')->execute(['person', $id, $tag('DEAT'), (string) $dy, $dy, $place($town)]); }
};
foreach (['Jean', 'Marie', 'Pierre', 'Louise'] as $i => $f) { $add($f, 'MAZAUD', $i % 2 ? 'female' : 'male', 1790 + 5 * $i, 1860 + $i, 'Paris, Seine, Île-de-France'); }
$add('Vivant', 'LACOMBE', 'male', 1800, 0, 'Paris, Seine, Île-de-France', 'living');
$add('Cachée', 'DURAND', 'female', 1800, 1870, 'Paris, Seine, Île-de-France', 'deceased', 1);
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || ''; if (shots) fs.mkdirSync(shots, {recursive: true});
    const shot = async (page, name) => { if (shots) await page.screenshot({path: path.join(shots, name + '.png')}); };
    const browser = await pw.chromium.launch();
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-visite-guidee', JSON.stringify({never: true, done: true})); } catch (_) {} });
        const page = await ctx.newPage();
        const errors = [], leaks = [];
        page.on('pageerror', e => errors.push(String(e.message)));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
        page.on('request', q => { if (q.method() !== 'GET' && /bunker|bkb/i.test(q.postData() || '')) leaks.push(q.url()); });
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openBunker && window.LCNDA_BUNKER?.plusB, null, {timeout: 30000});
        const G = fn => page.evaluate(fn);
        const advance = (min, prep = '') => page.evaluate(([m, p]) => { const D = window.LCNDA_EXT.bunkerDebug, g = D.game(); g.speed = 0; if (p) (new Function('g', p))(g); window.LCNDA_BUNKER.run(g, m); D.redraw(); }, [min, prep]);

        console.log('Navigateur');
        await t('accueil : quatre cases dans les réglages, le défi du jour, les scénarios 1693 / 1832 / 1879 / 1930 rangés par date', async () => {
            await G(() => window.LCNDA_EXT.openBunker()); await page.waitForSelector('[data-bk-new] [data-bkb-setup]');
            for (const k of ['fetes', 'morse', 'marche', 'pigeons']) assert.ok(await page.$eval(`[name="bk_${k}"]`, e => e.checked), k);
            assert.match(await page.$eval('[data-bkb-defi]', e => e.textContent), /Défi du jour.*Relever le défi du jour/s);
            await page.waitForFunction(() => /ancêtre/.test(document.querySelector('select[name="bk_scen"] option[value="h1832"]')?.textContent || ''), null, {timeout: 15000});
            assert.match(await page.$eval('select[name="bk_scen"] option[value="h1832"]', o => o.textContent), /4 ancêtres de ta famille/);
            const hist = await page.$$eval('select[name="bk_scen"] optgroup:last-child option', l => l.map(o => o.value)); assert.deepEqual(hist.slice(0, 4), ['h1693', 'h1709', 'h1720', 'h1832']);
            await page.selectOption('select[name="bk_scen"]', 'h1832'); assert.match(await page.$eval('[data-bk-scendesc]', e => e.textContent), /choléra arrive à Paris/);
            await shot(page, 'bunkerB-accueil');
        });
        await t('📜 1832 : la date, les ancêtres de Paris (ni le vivant ni la fiche confidentielle), le bouton ✨', async () => {
            await page.selectOption('select[name="bk_hn"]', '3'); await page.click('[data-bk-new] [type=submit]'); await page.waitForSelector('.bk-game [data-bkb="open"]');
            const info = await G(() => { const g = window.LCNDA_EXT.bunkerDebug.game(); return {names: g.people.map(p => p.name), scen: g.scen, opt: g.opt}; });
            assert.equal(info.scen, 'h1832'); assert.ok(info.names.every(n => /MAZAUD/.test(n)), info.names.join()); assert.ok(info.opt.fetes && info.opt.pigeons);
            assert.match(await page.$eval('[data-bk-clock]', e => e.textContent), /1er avril 1832/);
        });
        await t('🎉 la fête du jour : bandeau dans 👥 Habitants, « Fêter ça » → vivres en moins, moral en plus', async () => {
            await advance(10, "const B = window.LCNDA_BUNKER; g.bkb.fete = {k: 'mai', d: B.dayOf(g.t), done: false}; g.res.nourriture = 20; g.people.forEach(p => { p.mood = 40; });");
            await page.click('[data-bk="tab"][data-v="gens"]'); await page.waitForSelector('.bkb-banner [data-bkb="fete"]');
            assert.ok(await page.$eval('.bk-top [data-bkb="open"]', e => e.classList.contains('is-hot')));
            await shot(page, 'bunkerB-fete');
            await page.click('.bkb-banner [data-bkb="fete"]'); await page.waitForTimeout(200);
            const g = await G(() => { const g = window.LCNDA_EXT.bunkerDebug.game(); return {done: g.bkb.fete.done, food: g.res.nourriture, mood: Math.min(...g.people.map(p => p.mood))}; });
            assert.equal(g.done, true); assert.ok(g.food < 20); assert.ok(g.mood >= 55, String(g.mood)); assert.equal(await page.$('.bkb-banner [data-bkb="fete"]'), null, 'le bandeau suit');
        });
        await t('📡 le panneau ✨ : la table du morse, décoder le message (un essai raté, puis le bon mot)', async () => {
            await advance(10, "g.bkb.morse = {w: 'AMIS', d: window.LCNDA_BUNKER.dayOf(g.t), until: g.t + 600, tries: 0};");
            await page.click('.bk-top [data-bkb="open"]'); await page.waitForSelector('.bkb-panel');
            assert.equal(await page.$eval('.bkb-code', e => e.textContent), '.- -- .. ...'); assert.ok(await page.$$eval('.bkb-table span', l => l.length) >= 36);
            assert.match(await page.$eval('[data-bkb-sec="morse"]', e => e.textContent), /n’existe pas encore/, '1832 : pas de télégraphe électrique');
            await page.fill('[data-bkb-form="decode"] input', 'amie'); await page.click('[data-bkb-form="decode"] [type=submit]'); await page.waitForTimeout(150);
            assert.equal(await G(() => window.LCNDA_EXT.bunkerDebug.game().bkb.morse.tries), 1);
            await shot(page, 'bunkerB-morse');
            await page.fill('[data-bkb-form="decode"] input', 'Amis'); await page.click('[data-bkb-form="decode"] [type=submit]'); await page.waitForTimeout(150);
            assert.equal(await G(() => window.LCNDA_EXT.bunkerDebug.game().bkb.morse), null); assert.ok(await G(() => window.LCNDA_EXT.bunkerDebug.game().log.some(l => /Message décodé : « AMIS »/.test(l.txt))));
            await page.click('.bkb-panel [data-bk="gzclose"]');
        });
        await t('🕊️ lettres par pigeon : le pigeonnier, une lettre qui part et revient, l’onglet 🗺️ Région', async () => {
            await advance(20, "g.floors[0].slots[3] = 'pigeonnier';");
            await page.click('[data-bk="tab"][data-v="region"]'); await page.waitForSelector('.bkb-region [data-bkb="open"]');
            await page.click('.bkb-region [data-bkb="open"]'); await page.waitForSelector('[data-bkb-form="letter"]');
            await page.selectOption('[data-bkb-form="letter"] select[name="k"]', 'nouvelles'); await page.click('[data-bkb-form="letter"] [type=submit]'); await page.waitForTimeout(150);
            assert.equal(await G(() => window.LCNDA_EXT.bunkerDebug.game().bkb.pig.out.length), 1); assert.match(await page.$eval('[data-bkb-sec="pigeons"]', e => e.textContent), /En vol/);
            await shot(page, 'bunkerB-pigeons');
            await page.click('.bkb-panel [data-bk="gzclose"]');
            await advance(1440, 'g.bkb.pig.out.forEach(o => { o.lost = false; }); g.people.forEach(p => { p.hp = 100; p.ill = null; Object.keys(p.needs).forEach(k => { p.needs[k] = 90; }); });');
            assert.ok(await G(() => window.LCNDA_EXT.bunkerDebug.game().bkb.pig.inbox.length >= 1));
        });
        await t('🏪 les prix du jour dans 📯 Crieur, les quatre interrupteurs dans ⚙️ Réglages', async () => {
            await advance(10, "g.bkb.mkt.short = {r: 'bois', until: 99}; g.market.d = 0; window.LCNDA_BUNKER.marketDay(g); window.LCNDA_BUNKER.plusB.adjustMarket(g);");
            await page.click('[data-bk="tab"][data-v="radio"]'); await page.waitForSelector('.bkb-prices'); assert.match(await page.$eval('.bkb-prices', e => e.textContent), /pénurie/);
            await page.click('[data-bk="tab"][data-v="regl"]'); await page.waitForSelector('[data-bkb-regl] [data-bk-opt="fetes"]');
            assert.ok(await page.$eval('[data-bk-opt="fetes"]', e => e.checked && !!e.closest('.ui-toggle')));
            await page.click('[data-bkb-regl] label:has([data-bk-opt="fetes"])'); await page.waitForTimeout(150);
            assert.equal(await G(() => window.LCNDA_EXT.bunkerDebug.game().opt.fetes), false); await page.click('[data-bkb-regl] label:has([data-bk-opt="fetes"])');
        });
        await t('📅 le défi du jour : même graine que la date, record gardé sur cet ordinateur (jamais une clé « genealogie- »)', async () => {
            await page.click('[data-bk="menu"]'); await page.waitForSelector('[data-bkb="defi"]');
            await page.fill('input[name="bk_city_txt"]', 'Valombre');
            await G(() => { const f = document.querySelector('[data-picker][data-pk-opts*="bk_me"]'); window.LCNDA_PICKER.pickerSet(f, 1); });
            await page.click('[data-bkb="defi"]'); await page.waitForSelector('.bk-game [data-bkb="open"]');
            const info = await G(() => { const g = window.LCNDA_EXT.bunkerDebug.game(), D = window.LCNDA_BUNKER.plusB.defiOf(); return {defi: g.bkb.defi, seed: g.seed, want: D.seed, scen: g.scen, wscen: D.scen, diff: g.diff, today: D.date}; });
            assert.equal(info.defi, info.today); assert.equal(info.seed, info.want); assert.equal(info.scen, info.wscen); assert.equal(info.diff, 'normal');
            await advance(1440 + 60, 'g.people.forEach(p => { p.hp = 100; Object.keys(p.needs).forEach(k => { p.needs[k] = 90; }); });');
            const rec = await G(() => JSON.parse(localStorage.getItem('lcnda-bunker-defi') || '{}')); assert.ok(rec.days?.[info.today]?.days >= 1, JSON.stringify(rec));
            assert.equal(await G(() => Object.keys(localStorage).filter(k => /^genealogie-.*(bunker|defi)/.test(k)).length), 0);
        });
        await t('390 px et sombre : accueil, partie, panneau ✨ sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            await G(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); });
            const over = () => G(() => { const d = document.querySelector('.bk-dlg'); return Math.max(document.documentElement.scrollWidth - innerWidth, (d.firstElementChild?.scrollWidth || 0) - d.clientWidth); });
            assert.ok(await over() <= 1, `partie : ${await over()}px de trop`);
            await advance(10, "g.bkb.morse = {w: 'VIVRES', d: window.LCNDA_BUNKER.dayOf(g.t), until: g.t + 600, tries: 0}; g.floors[0].slots[4] = 'pigeonnier';");
            await page.click('.bk-top [data-bkb="open"]'); await page.waitForSelector('.bkb-panel');
            const w = await G(() => { const p = document.querySelector('.bkb-panel'); return p.scrollWidth - p.clientWidth; }); assert.ok(w <= 1, `panneau : ${w}px de trop`);
            const bg = await page.$eval('.bkb-panel', e => getComputedStyle(e).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'le panneau suit le mode sombre');
            await shot(page, 'bunkerB-panneau-390-sombre');
            await page.click('.bkb-panel [data-bk="gzclose"]'); await page.click('[data-bk="menu"]'); await page.waitForSelector('[data-bkb-defi]');
            assert.ok(await over() <= 1, `accueil : ${await over()}px de trop`); await shot(page, 'bunkerB-accueil-390-sombre');
            await G(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'default'})); A.applyDesign(); });
        });
        await t('en anglais : l’accueil, le panneau ✨ et le journal sont traduits', async () => {
            await page.setViewportSize({width: 1440, height: 950});
            await G(() => { localStorage.setItem('lcnda-langue', 'en'); }); await page.goto(base);
            await page.waitForFunction(() => window.LCNDA_I18N?.lang === 'en' && window.LCNDA_EXT?.openBunker && window.LCNDA_BUNKER?.plusB, null, {timeout: 30000});
            await G(() => window.LCNDA_EXT.openBunker()); await page.waitForSelector('[data-bkb-defi]');
            const txt = await page.$eval('[data-bk-new]', e => e.textContent);
            assert.match(txt, /Calendar celebrations/); assert.match(txt, /Daily challenge/); assert.doesNotMatch(txt, /Fêtes du calendrier|Défi du jour|Relever le défi/);
            await page.click('[data-bk="resume"]'); await page.waitForSelector('.bk-top [data-bkb="open"]');
            await advance(10, "g.bkb.morse = {w: 'EAU', d: window.LCNDA_BUNKER.dayOf(g.t), until: g.t + 600, tries: 0};");
            await page.click('.bk-top [data-bkb="open"]'); await page.waitForSelector('.bkb-panel');
            const p = await page.$eval('.bkb-panel', e => e.textContent); assert.match(p, /Celebrations, Morse, pigeons and market/); assert.match(p, /The Morse table/); assert.doesNotMatch(p, /Fêtes du calendrier|Messages en morse|La table du morse/);
            assert.equal(await G(() => window.LCNDA_BUNKER.SCENARIOS.h1832[1]), 'The cholera of 1832');
            await shot(page, 'bunkerB-en');
            await page.click('.bkb-panel [data-bk="gzclose"]'); await page.click('[data-bk="close"]');
            await G(() => { localStorage.setItem('lcnda-langue', 'fr'); });
        });
        await t('consultation (kiosque) : le bunker s’ouvre, le panneau ✨ aussi, rien n’est envoyé au serveur', async () => {
            await page.goto(base); await page.waitForFunction(() => window.LCNDA_EXT?.openBunker && window.LCNDA_BUNKER?.plusB, null, {timeout: 30000});
            await G(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.openBunker(); }); await page.waitForSelector('[data-bkb-defi]');
            await page.click('[data-bk="resume"]'); await page.waitForSelector('.bk-top [data-bkb="open"]');
            await page.click('.bk-top [data-bkb="open"]'); await page.waitForSelector('.bkb-panel');
        });
        await t('jamais rien du bunker envoyé au serveur', () => assert.deepEqual(leaks, []));
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    finish();
})();
function finish() { console.log(failures ? `✗ ${failures} échec(s)` : `✓ bunker, extension B : ${count} vérifications`); process.exit(failures ? 1 : 0); }
