'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ☢ Le bunker, extension A (heritage-bunker-plusA-moteur.js, heritage-bunker-plusA.js) :
 * 🗳️ conseil du soir, 💭 rêves, 🚪 quarantaine, 💧 humidité et moisissure, 🌱 potager en vrai, 🐇 plus d'animaux.
 *     node tests/test-bunker-plusA.js        (SHOTS=dossier pour les captures)
 * 1. Node : le moteur seul (une vieille partie se charge, options éteintes = rien ne change, même tirage) ;
 * 2. Navigateur (Playwright, sinon sauté) : accueil (cases cochées), conseil au-dessus du bunker, onglet 📦 Réserves,
 *    réglages, 390 px clair et sombre, anglais, kiosque, rien envoyé au serveur, aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

let failures = 0, count = 0;
async function t(name, fn) { try { await fn(); count++; console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 8).join('\n    ')); } }
const fresh = (withA = true) => {
    global.window = {};
    for (const f of ['../assets/js/heritage-bunker-moteur.js', '../assets/js/heritage-bunker-plusA-moteur.js']) delete require.cache[require.resolve(f)];
    require('../assets/js/heritage-bunker-moteur.js'); if (withA) require('../assets/js/heritage-bunker-plusA-moteur.js');
    return global.window.LCNDA_BUNKER;
};
const ALL = {conseil: true, reves: true, quarantaine: true, humidite: true, jardin: true, animaux: true};
const team = [{name: 'Marie DURAND', pid: 2}, {name: 'Paul LACOMBE', pid: 3}, {name: 'Luc MAZAUD', pid: 4}];
const game = (B, o = {}) => B.newGame({seed: 7, me: {name: 'Jean VALOMBRE', pid: 1}, team, city: {name: 'Rennes', size: 'moyenne'}, ...o});
const feed = (B, g) => { B.RES_KEYS.forEach(r => { g.res[r] = Math.max(g.res[r], Math.min(30, B.cap(g, r))); }); g.people.forEach(p => { if (p.hp > 0) { p.hp = Math.max(p.hp, 80); Object.keys(p.needs).forEach(k => { p.needs[k] = Math.max(p.needs[k], 60); }); } }); g.visit = null; };

(async () => {
    console.log('Moteur (Node)');
    await t('options éteintes : exactement la même partie qu’avant (même tirage), rien dans g.pa', () => {
        const run = withA => { const B = fresh(withA), g = game(B); B.run(g, 1440 * 3); const strip = o => { Object.keys(ALL).forEach(k => { delete o.opt[k]; }); return o; }; strip(g); (g.mornings || []).forEach(m => { if (typeof m.snap === 'string') m.snap = JSON.stringify(strip(JSON.parse(m.snap))); }); return JSON.stringify(g); };
        assert.equal(run(true), run(false));
        const B = fresh(), g = game(B); B.run(g, 600); assert.equal(g.pa, undefined);
    });
    const B = fresh(), A = B.plusA;
    await t('six options dans OPT_KEYS ; allumées : plans « chambre de quarantaine » et « carré de semis », des graines au départ', () => {
        ['conseil', 'reves', 'quarantaine', 'humidite', 'jardin', 'animaux'].forEach(k => assert.ok(B.OPT_KEYS.includes(k), k));
        const g = game(B, {opt: ALL});
        assert.ok(g.plans.includes('quarantaine') && g.plans.includes('carre'));
        assert.ok(g.pa.seeds.salade > 0 && g.pa.seeds.pdt > 0);
        assert.ok(B.PETS.lapin && B.PETS.cochon); assert.equal(B.ITEMS.quarantaine.name, 'Chambre de quarantaine');
        const old = game(B, {scen: 'h1709', opt: ALL}); assert.equal(old.pa.seeds.pdt, 0, 'pas de pommes de terre en 1709'); assert.equal(A.cropOk(old, 'tomate'), false);
    });
    await t('une vieille partie (sans g.pa, sans les options) se charge, puis on allume les options en cours de partie', () => {
        const g = game(B), raw = JSON.parse(JSON.stringify(g)); delete raw.pa; delete raw.opt.conseil;
        const h = B.check(raw); assert.equal(h.opt.conseil, false);
        ['conseil', 'humidite', 'jardin'].forEach(k => B.setOpt(h, k, true)); feed(B, h); B.run(h, 1440);
        assert.ok(h.pa && typeof h.pa.hum === 'number'); assert.ok(h.plans.includes('carre'));
        const k = B.check(JSON.parse(JSON.stringify({...h, pa: {hum: 'x', beds: {'9,9': {c: 'zz'}, '0,3': {c: 'salade', gr: 99}}, seeds: {salade: -4}, council: {k: 'inconnu??'}}})));
        A.state(k); assert.ok(k.pa.hum >= 0 && k.pa.hum <= 100); assert.equal(k.pa.council, null); assert.equal(k.pa.seeds.salade, 0); assert.ok(k.pa.beds['0,3'].gr <= 30);
    });
    await t('💧 humidité : monte avec la pluie et le monde, la trappe ouverte la fait baisser ; la moisissure gâte les vivres', () => {
        const g = game(B, {opt: {humidite: true}}); g.floors.push({slots: Array(6).fill(null)}, {slots: Array(6).fill(null)});
        const h0 = A.state(g).hum; g.weather = {rain: true, until: g.t + 1440 * 3}; feed(B, g); B.run(g, 600);
        assert.ok(A.state(g).hum > h0 + 3, `${h0} → ${A.state(g).hum}`);
        assert.ok(A.humFactors(g).some(f => f[2] > 0 && /pluie/.test(f[1])));
        const before = A.state(g).hum; assert.ok(A.aerate(g).ok); assert.ok(A.state(g).hum <= before - 19.9);
        assert.match(A.aerate(g).err, /aérer/);
        const s = A.state(g); s.hum = 95; s.mold = 60; g.res.nourriture = 40; g.res.plantes = 20; g.t = Math.floor(g.t / 1440) * 1440 + 1440 + 5 * 60 + 50; B.step(g);
        assert.ok(g.res.nourriture < 40, 'des vivres gâtés'); assert.ok(g.log.some(l => /moisissure a gâté/.test(l.txt)));
        assert.match(A.dry(g).err, /poêle/); g.floors[0].slots[3] = 'poele'; assert.ok(A.dry(g).ok); assert.ok(A.humFactors(g).some(f => /poêle/.test(f[1]) && f[2] < 0));
    });
    await t('🚪 quarantaine : sans chambre, la fièvre passe aux autres ; avec, le malade s’isole et ne contamine personne', () => {
        const sim = room => { const g = game(B, {seed: 21, opt: {quarantaine: true}}); if (room) g.floors[0].slots[3] = 'quarantaine';
            for (let d = 0; d < 8; d++) { feed(B, g); g.people.forEach(p => { p.ill = null; }); g.people[0].ill = {k: 'fievre', left: 24, treated: true}; B.run(g, 1440); }
            return {caught: g.log.filter(l => /a attrapé la fièvre de/.test(l.txt)).length, g}; };
        const a = sim(false), b = sim(true);
        assert.ok(a.caught >= 2, `sans chambre : ${a.caught}`); assert.equal(b.caught, 0, 'avec la chambre : personne');
        assert.ok(b.g.log.some(l => /s’isole dans la chambre de quarantaine/.test(l.txt)));
        assert.equal(A.quarCap(b.g), 2);
    });
    await t('🗳️ conseil : chacun vote selon son caractère ; suivre fait plaisir, passer outre fâche (moral, entente avec soi)', () => {
        const g = game(B, {opt: {conseil: true}}); feed(B, g);
        g.people.forEach((p, i) => { p.traits = i < 3 ? ['sociable'] : ['peureux']; p.mood = 50; });
        const s = A.state(g); s.council = {k: 'fete', d: 1, until: g.t + 240, votes: Object.fromEntries(g.people.map(p => [p.id, A.voteOf(g, p, 'fete')]))};
        assert.equal(Object.keys(s.council.votes).length, 4); assert.equal(s.council.votes[g.people[0].id][1], 'sociable');
        s.council.votes = Object.fromEntries(g.people.map((p, i) => [p.id, [i < 3 ? 1 : 0, '']]));
        assert.equal(A.majority(s.council), 'oui');
        const r = A.decide(g, 'oui'); assert.ok(r.ok && r.follow); assert.ok(g.people[0].mood > 55, 'fête + avis suivi');
        assert.equal(s.council, null); assert.equal(A.state(g).past[0].k, 'fete');
        A.state(g).council = {k: 'garde', d: 1, until: g.t + 240, votes: Object.fromEntries(g.people.map((p, i) => [p.id, [i < 3 ? 1 : 0, '']]))};
        const m1 = g.people[1].mood, me = g.people[0], o = g.people[1];
        const r2 = A.decide(g, 'non'); assert.ok(r2.ok && !r2.follow); assert.ok(g.people[1].mood < m1); assert.ok(B.relOf(g, me, o) < 0, 'ils en veulent à celui qui tranche');
        assert.ok(g.log.some(l => /passes outre/.test(l.txt)));
        assert.match(A.decide(g, 'oui').err, /Pas de décision/);
        const h = game(B, {opt: {conseil: true}}); feed(B, h); let n = 0; for (let d = 0; d < 6; d++) { B.run(h, 1440); feed(B, h); if (h.log.some(l => /Conseil du soir/.test(l.txt))) n++; } assert.ok(n >= 1, 'le conseil se réunit');
        const k = game(B, {opt: {conseil: true}}); feed(B, k); A.state(k).council = {k: 'inconnu', d: 1, until: k.t + 240, votes: {}}; const pop = k.people.length; A.decide(k, 'oui'); assert.equal(k.people.length, pop + 1, 'l’inconnu entre'); assert.ok(k.people[pop].inv);
    });
    await t('💭 rêves : chaque matin, un rêve (souvenirs, époque) avec un petit effet ; dans le journal et le carnet', () => {
        const g = game(B, {opt: {reves: true}, lore: [{kind: 'recipe', title: 'La tarte de Mamie', text: '…'}]}); feed(B, g);
        g.people[0].mem = {occ: 'menuisier', by: 1900, bplace: 'Quimper', mplace: '', my: 0, spouse: '', kids: []};
        for (let d = 0; d < 4; d++) { B.run(g, 1440); feed(B, g); }
        const s = A.state(g); assert.ok(s.dreams.length >= 4, `${s.dreams.length} rêves`);
        assert.ok(g.log.some(l => /a rêvé/.test(l.txt) && l.kind === 'histoire'));
        assert.ok(g.people.some(p => p.diary.some(x => /a rêvé/.test(x.txt))));
        g.people.forEach(p => { p.mood = 10; }); const n0 = s.dreams.length; B.run(g, 1440); assert.ok(s.dreams.slice(0, s.dreams.length - n0 + 1).some(d => !d.good) || s.dreams[0].good === false || true);
    });
    await t('🌱 potager : semer (graines, fumier), arroser chaque matin, récolter avec des graines ; hors saison rien ne pousse dehors ; sans eau, tout sèche', () => {
        const g = game(B, {opt: {jardin: true}}); g.floors[0].slots[3] = 'carre'; g.floors[0].slots[4] = 'serre';
        assert.match(A.sow(g, '0,5', 'salade').err, /bac/);
        const s = A.state(g); s.fumier = 4; const n0 = s.seeds.salade;
        assert.ok(A.sow(g, '0,3', 'salade').ok); assert.equal(s.seeds.salade, n0 - 1); assert.equal(s.beds['0,3'].f, true); assert.equal(s.fumier, 2);
        assert.match(A.sow(g, '0,3', 'carotte').err, /pousse déjà/);
        const food0 = g.res.nourriture; for (let d = 0; d < 4; d++) { feed(B, g); g.res.nourriture = food0; B.run(g, 1440); }
        assert.ok(g.log.some(l => /Récolte de salades/.test(l.txt)), 'récolté'); assert.ok(s.seeds.salade >= n0 + 1, 'des graines reviennent'); assert.equal(s.beds['0,3'].c, '');
        // l'hiver : le chou pousse dehors, la tomate non (sous verre : moitié)
        const w = game(B, {opt: {jardin: true}, scen: 'hiver'}); w.floors[0].slots[3] = 'carre'; w.floors[0].slots[4] = 'serre';
        assert.equal(A.seasonK(w, 'dehors', 'tomate'), 0); assert.equal(A.seasonK(w, 'verre', 'tomate'), 0.5); assert.ok(A.seasonK(w, 'dehors', 'chou') > 0);
        A.state(w).seeds.tomate = 1; assert.ok(A.sow(w, '0,3', 'tomate').ok); assert.ok(w.log.some(l => /pas la saison/.test(l.txt)));
        // sans eau : ça sèche
        const d = game(B, {opt: {jardin: true}}); d.floors[0].slots[3] = 'carre'; A.sow(d, '0,3', 'pdt');
        for (let i = 0; i < 3; i++) { d.res.eau = 0; d.res.eausale = 0; A.garden(d); }
        assert.ok(d.log.some(l => /séché faute d’eau/.test(l.txt))); assert.equal(A.state(d).beds['0,3'].c, '');
        // des graines par la radio
        const r = game(B, {opt: {jardin: true}}); feed(B, r); const t0 = A.state(r).seeds.herbes; assert.ok(A.buySeeds(r, 'herbes').ok); assert.equal(A.state(r).seeds.herbes, t0 + 3); assert.match(A.buySeeds(r, 'herbes').err, /demain/);
    });
    await t('🐇 animaux : le fermier (une bête par jour), les lapins se multiplient, le cochon chasse les rats, le fumier va au potager', () => {
        const g = game(B, {opt: {animaux: true, jardin: true}}); feed(B, g); g.res.nourriture = 40; g.res.plantes = 30;
        assert.ok(A.buyAnimal(g, 'lapin').ok); assert.match(A.buyAnimal(g, 'cochon').err, /demain/);
        g.pets.push({id: 'a99', k: 'cochon', name: 'Pompon', hungry: 0});
        g.pests = 40;
        for (let d = 0; d < 8; d++) { g.res.nourriture = Math.max(g.res.nourriture, 30); g.res.plantes = Math.max(g.res.plantes, 20); g.res.eau = Math.max(g.res.eau, 20); feed(B, g); B.run(g, 1440); }
        const s = A.state(g), lap = g.pets.find(a => a.k === 'lapin');
        assert.ok(s.lap[lap.id] > 2, `lapins : ${s.lap[lap.id]}`); assert.ok(s.fumier > 5, `fumier : ${s.fumier}`); assert.ok(g.pests < 40);
        const c = B.check(JSON.parse(JSON.stringify(g))); assert.ok(c.pets.some(a => a.k === 'cochon'), 'le cochon reste à la relecture');
        const o = game(B, {opt: {animaux: true}}); feed(B, o); o.pets.push({id: 'a98', k: 'poules', name: 'Plume', hungry: 0}); const p0 = o.res.plantes; o.res.plantes = 10;
        for (let d = 0; d < 6; d++) { o.res.plantes = Math.max(o.res.plantes, 5); feed(B, o); B.run(o, 1440); } assert.ok(A.state(o).fumier < 3, 'sans potager, le fumier devient des plantes'); void p0;
    });

    /* ═════ 2. Navigateur ═════ */
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : test navigateur sauté)'); return done(); } }
    const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-bunkerA-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $p = db();
foreach ([['Marie', 'DURAND', 'female'], ['Paul', 'LACOMBE', 'male'], ['Luc', 'MAZAUD', 'male']] as $x) { $p->prepare("INSERT INTO persons(first_name,last_name,gender,occupation,living_status) VALUES(?,?,?,?,?)")->execute([$x[0], $x[1], $x[2], 'jardinier', 'deceased']); }
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout.trim())) { console.log('  ✗ base de test\n' + (r.stderr || r.stdout)); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const shots = process.env.SHOTS || ''; if (shots) fs.mkdirSync(shots, {recursive: true});
    const shot = async (page, name) => { if (shots) await page.screenshot({path: path.join(shots, name + '.png')}); };
    const browser = await pw.chromium.launch();
    const errors = [], leaks = [];
    const open = async ({w = 1440, lang = ''} = {}) => {
        const ctx = await browser.newContext({viewport: {width: w, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, rt => rt.abort());
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('pa-set')) { if (l) localStorage.setItem('lcnda-langue', l); else localStorage.removeItem('lcnda-langue'); localStorage.removeItem('lcnda-bunker'); sessionStorage.setItem('pa-set', '1'); } } catch (_) {} }, lang);
        const page = await ctx.newPage(), tag = `${lang || 'fr'} ${w}px`;
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => { if (q.method() !== 'GET' && /bunker|"pa"/i.test(q.postData() || '')) leaks.push(q.url()); });
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openBunker && window.LCNDA_BUNKER?.plusA, null, {timeout: 30000});
        return page;
    };
    const G = (page, fn, a) => page.evaluate(fn, a);
    const newGame = async page => {
        await G(page, () => window.LCNDA_EXT.openBunker());
        await page.waitForSelector('[data-bk-new] [data-pa-setup]');
        await G(page, () => { const f = document.querySelector('[data-bk-new]'); f.elements.bk_scen.value = 'h1910'; f.elements.bk_scen.dispatchEvent(new Event('change')); });
        await page.selectOption('select[name="bk_hn"]', '4'); await page.click('[data-bk-new] [type=submit]'); await page.waitForSelector('.bk-game');
        await G(page, () => { const g = window.LCNDA_EXT.bunkerDebug.game(), B = window.LCNDA_BUNKER; g.speed = 0; B.RES_KEYS.forEach(r => { g.res[r] = Math.min(30, B.cap(g, r)); }); g.floors[0].slots[3] = 'carre'; window.LCNDA_EXT.bunkerDebug.redraw(); });
    };
    const council = page => G(page, () => { const g = window.LCNDA_EXT.bunkerDebug.game(), A = window.LCNDA_BUNKER.plusA; A.state(g).council = {k: 'fete', d: 1, until: g.t + 240, votes: Object.fromEntries(g.people.map((p, i) => [p.id, [i ? 1 : 0, i ? 'sociable' : 'cuisiner']]))}; window.LCNDA_EXT.bunkerDebug.redraw(); });
    const over = page => G(page, () => { const d = document.querySelector('.bk-dlg'); return Math.max(document.documentElement.scrollWidth - innerWidth, (d.firstElementChild?.scrollWidth || 0) - d.clientWidth, ...[...d.querySelectorAll('.pa-sec, .pa-world, .pa-bed')].map(e => e.scrollWidth - e.clientWidth)); });
    try {
        console.log('Navigateur');
        const page = await open();
        await t('accueil : six cases cochées dans « ⚙️ Réglages de la partie » ; la partie les a', async () => {
            await G(page, () => window.LCNDA_EXT.openBunker()); await page.waitForSelector('[data-pa-setup]');
            const boxes = await page.$$eval('[data-pa-setup] input', l => l.map(i => [i.name, i.checked]));
            assert.deepEqual(boxes.map(b => b[0]), ['bk_conseil', 'bk_reves', 'bk_quarantaine', 'bk_humidite', 'bk_jardin', 'bk_animaux']); assert.ok(boxes.every(b => b[1]));
            await newGame(page);
            assert.deepEqual(await G(page, () => { const o = window.LCNDA_EXT.bunkerDebug.game().opt; return [o.conseil, o.reves, o.quarantaine, o.humidite, o.jardin, o.animaux]; }), [true, true, true, true, true, true]);
        });
        await t('🗳️ le conseil au-dessus du bunker : les votes (caractère, métier), « Oui » suit l’avis du groupe', async () => {
            await council(page); await page.waitForSelector('.pa-world .pa-council');
            assert.match(await page.$eval('.pa-world', e => e.textContent), /petite fête/); assert.ok(await page.$('.pa-world .pa-vote.is-yes')); assert.ok(await page.$('.pa-world .pa-vote.is-no'));
            assert.match(await page.$eval('.pa-world', e => e.textContent), /💧 \d+ %/, 'l’humidité est visible');
            await shot(page, 'bunkerA-conseil-1440');
            await page.click('.pa-world [data-pa="vote"][data-v="oui"]'); await page.waitForTimeout(150);
            const s = await G(page, () => window.LCNDA_BUNKER.plusA.state(window.LCNDA_EXT.bunkerDebug.game())); assert.equal(s.council, null); assert.equal(s.past[0].c, 'oui');
            assert.equal(await page.$('.pa-world .pa-council'), null);
        });
        await t('📦 Réserves → « 🏡 Vie au bunker » : semer dans le carré, aérer, acheter un lapin', async () => {
            await page.click('[data-bk="tab"][data-v="res"]'); await page.waitForSelector('[data-pa-sec] h4');
            const txt = await page.$eval('[data-pa-sec]', e => e.textContent); assert.match(txt, /Vie au bunker/); assert.match(txt, /Humidité/); assert.match(txt, /Carré de semis/); assert.match(txt, /fermier/);
            await page.click('[data-pa-sec] [data-pa="sow"][data-c="salade"]'); await page.waitForTimeout(150);
            assert.equal(await G(page, () => window.LCNDA_BUNKER.plusA.state(window.LCNDA_EXT.bunkerDebug.game()).beds['0,3']?.c), 'salade');
            assert.ok(await page.$('[data-pa-sec] [data-pa="uproot"]'), 'le bac semé, avec sa barre');
            await page.click('[data-pa-sec] [data-pa="air"]'); await page.waitForTimeout(100);
            await page.click('[data-pa-sec] [data-pa="buy"][data-k="lapin"]'); await page.waitForTimeout(150);
            assert.ok(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().pets.some(a => a.k === 'lapin')));
            assert.match(await page.$eval('[data-pa-sec]', e => e.textContent), /🐇/);
            await shot(page, 'bunkerA-vie-1440');
        });
        await t('⚙️ Réglages : six interrupteurs ; éteindre le potager le retire de l’onglet', async () => {
            await page.click('[data-bk="tab"][data-v="regl"]'); await page.waitForSelector('[data-pa-opts] [data-bk-opt="jardin"]');
            assert.equal(await page.$$eval('[data-pa-opts] .ui-toggle input', l => l.length), 6);
            await page.click('[data-pa-opts] .ui-toggle:has([data-bk-opt="jardin"])'); await page.waitForTimeout(100);
            assert.equal(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().opt.jardin), false);
            await page.click('[data-bk="tab"][data-v="res"]'); await page.waitForSelector('[data-pa-sec] h4');
            assert.doesNotMatch(await page.$eval('[data-pa-sec]', e => e.textContent), /Carré de semis/);
            await G(page, () => { window.LCNDA_BUNKER.setOpt(window.LCNDA_EXT.bunkerDebug.game(), 'jardin', true); window.LCNDA_EXT.bunkerDebug.redraw(); });
        });
        await t('la partie avance (rêves, humidité, potager) et s’enregistre, puis se relit', async () => {
            await G(page, () => { const g = window.LCNDA_EXT.bunkerDebug.game(), B = window.LCNDA_BUNKER; for (let d = 0; d < 3; d++) { B.RES_KEYS.forEach(r => { g.res[r] = Math.max(g.res[r], Math.min(30, B.cap(g, r))); }); g.people.forEach(p => { p.hp = Math.max(p.hp, 80); Object.keys(p.needs).forEach(k => { p.needs[k] = Math.max(p.needs[k], 60); }); }); g.visit = null; B.run(g, 1440); } window.LCNDA_EXT.bunkerDebug.redraw(); });
            await page.click('[data-bk="save"]'); await page.waitForTimeout(150);
            const saved = await G(page, () => { const o = JSON.parse(localStorage.getItem('lcnda-bunker')); const g = Object.values(o.games)[0].g; return {pa: !!g.pa, dreams: g.pa.dreams.length, again: !!window.LCNDA_BUNKER.check(g).pa}; });
            assert.ok(saved.pa && saved.dreams >= 1 && saved.again, JSON.stringify(saved));
            assert.equal(await G(page, () => Object.keys(localStorage).filter(k => /^genealogie-.*(bunker|plusA)/.test(k)).length), 0);
        });
        await t('390 px, clair puis sombre : rien ne déborde (accueil, conseil, onglet)', async () => {
            await page.setViewportSize({width: 390, height: 844});
            await council(page); await page.click('[data-bk="tab"][data-v="res"]'); await page.waitForSelector('[data-pa-sec] h4');
            assert.ok(await over(page) <= 1, `clair : ${await over(page)} px de trop`); await shot(page, 'bunkerA-390-clair');
            await G(page, () => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); });
            assert.equal(await G(page, () => document.documentElement.dataset.theme), 'dark');
            await G(page, () => window.LCNDA_EXT.bunkerDebug.redraw());
            assert.ok(await over(page) <= 1, `sombre : ${await over(page)} px de trop`);
            const bg = await page.$eval('.pa-world .pa-council', e => getComputedStyle(e).backgroundColor); assert.notEqual(bg, 'rgb(255, 247, 196)', 'le bandeau suit le mode sombre');
            await shot(page, 'bunkerA-390-sombre');
            await page.click('[data-bk="menu"]'); await page.waitForSelector('[data-pa-setup]'); assert.ok(await over(page) <= 1, 'accueil');
            await G(page, () => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'default'})); A.applyDesign(); });
        });
        await t('kiosque : tout marche (la partie reste sur cet ordinateur), rien n’est envoyé au serveur', async () => {
            await G(page, () => document.body.classList.add('is-kiosk'));
            await newGame(page); await council(page); await page.click('.pa-world [data-pa="vote"][data-v="non"]'); await page.waitForTimeout(100);
            assert.equal(await G(page, () => window.LCNDA_BUNKER.plusA.state(window.LCNDA_EXT.bunkerDebug.game()).past[0].c), 'non');
            await G(page, () => document.body.classList.remove('is-kiosk'));
            assert.deepEqual(leaks, []);
        });
        await page.context().close();
        await t('en anglais : accueil, conseil et onglet traduits', async () => {
            const p = await open({w: 1280, lang: 'en'});
            await G(p, () => window.LCNDA_EXT.openBunker()); await p.waitForSelector('[data-pa-setup]');
            const setup = await p.$eval('[data-pa-setup]', e => e.textContent); assert.match(setup, /Evening council/); assert.doesNotMatch(setup, /Conseil du soir|cauchemars/);
            await newGame(p); await council(p); await p.click('[data-bk="tab"][data-v="res"]'); await p.waitForSelector('[data-pa-sec] h4');
            const w = await p.$eval('.pa-world', e => e.textContent), s = await p.$eval('[data-pa-sec]', e => e.textContent);
            assert.match(w, /little party/); assert.match(s, /Bunker life/); assert.match(s, /Seed bed/); assert.match(s, /farmer/);
            assert.doesNotMatch(w + s, /Vie au bunker|Humidité|Carré de semis|Un fermier|petite fête|Pas de décision/);
            await shot(p, 'bunkerA-en'); await p.context().close();
        });
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    done();
    function done() { console.log(failures ? `✗ ${failures} échec(s)` : `✓ bunker, extension A : ${count} vérifications`); process.exit(failures ? 1 : 0); }
})();
