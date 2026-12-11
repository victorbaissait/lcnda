'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ☢ Le bunker, extension C (heritage-bunker-plusC-moteur.js et heritage-bunker-plusC.js) :
 * 📖 journal de bord, 🧱 agrandir et déplacer au clavier, 🏘️ le grand départ, 🌙 mode tranquille, 🎁 héritage entre parties, 👨‍👩‍👧 générations.
 *     node tests/test-bunker-plusC.js        (SHOTS=dossier pour les captures ; NODE_ONLY=1 : sans navigateur)
 * 1. Node : le moteur (une vieille partie sans les nouveautés se charge ; chaque nouveauté s'éteint par son option).
 * 2. Navigateur : accueil, réglages, agrandir (↶ Annuler), Alt + flèches, journal page par page, lignée, départ et écran de fin, héritage
 *    (localStorage, jamais en base) ; 390 px clair et sombre, anglais, mode consultation (kiosque) ; aucune erreur JS.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

let failures = 0;
async function t(name, fn) { try { await fn(); console.log('  ✓ ' + name); } catch (e) { failures++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e).toString().split('\n').slice(0, 6).join('\n    ')); } }

/* ═════ 1. Node : le moteur ═════ */
global.window = globalThis;
require('../assets/js/heritage-bunker-moteur.js'); require('../assets/js/heritage-bunker-plusC-moteur.js');
const B = window.LCNDA_BUNKER, C = B.plusC;
const ALL = {journal: true, agrandir: true, depart: true, lignee: true, heritage: true};
const game = (o = {}) => B.newGame({seed: 7, me: {name: 'Jean MAZAUD', pid: 1, gender: 'male'}, team: [{name: 'Marie MAZAUD', pid: 2, gender: 'female'}, {name: 'Paul LACOMBE', pid: 3, gender: 'male'}], city: {name: 'Tulle', size: 'moyenne'}, ...o, opt: {...ALL, ...(o.opt || {})}});
const fill = g => B.RES_KEYS.forEach(r => { g.res[r] = Math.min(60, B.cap(g, r)); });
const keepAlive = g => g.people.forEach(p => { if (p.hp > 0) { p.hp = Math.max(p.hp, 80); Object.keys(p.needs).forEach(k => { p.needs[k] = Math.max(p.needs[k], 70); }); } });
const days = (g, n) => { for (let i = 0; i < n * 24; i++) { keepAlive(g); g.visit = null; B.run(g, 60); } };

(async () => {
    console.log('Node');
    await t('les options, la difficulté « 🌙 Tranquille » en premier, deux sortes de plus au coffre (avant « souvenir »)', () => {
        ['journal', 'agrandir', 'depart', 'lignee', 'heritage'].forEach(k => assert.ok(B.OPT_KEYS.includes(k), k));
        assert.deepEqual(Object.keys(B.DIFFS)[0], 'tranquille'); assert.ok(B.DIFFS.tranquille.calm); assert.equal(B.DIFFS.tranquille.l, '🌙 Tranquille');
        const k = B.HEIRLOOMS.map(h => h[0]); assert.ok(k.indexOf('semence') >= 0 && k.indexOf('instrument') >= 0); assert.equal(k[k.length - 1], 'souvenir');
        const g = B.newGame({seed: 2, me: {name: 'A'}, coffre: [{title: 'Le violon du grand-père'}, {title: 'Sachet de graines de tomates'}], city: {name: 'X'}});
        assert.deepEqual(g.coffre.map(c => c.bonus), ['instrument', 'semence']);
    });
    await t('une vieille partie (sans g.plusC, sans les nouvelles options) se charge et joue : rien ne change', () => {
        const g = B.newGame({seed: 9, me: {name: 'A'}, team: [{name: 'B'}], city: {name: 'X'}});
        const raw = JSON.parse(JSON.stringify(g)); delete raw.plusC; raw.opt = {meteo: true}; raw.diff = 'normal';
        const h = B.check(raw); assert.equal(h.opt.journal, false); assert.equal(h.floors[0].slots.length, 6);
        days(h, 3); assert.equal(C.pages(h).length, 0, 'option éteinte : pas de page'); assert.equal(h.floors[0].slots.length, 6);
        assert.ok(h.plusC && Array.isArray(h.plusC.pages));
        const bad = B.check({...raw, plusC: {pages: 'x', line: 5, depart: 'oui', tally: [1]}}); assert.deepEqual(bad.plusC.pages, []); assert.equal(bad.plusC.depart, null);
    });
    await t('📖 journal de bord : une page par jour (faits, qui a fait quoi, météo, saison, morts) ; relue d’un fichier', () => {
        const g = game(); fill(g); const p = g.people[1]; B.setJob(g, p.id, 'creuser');
        days(g, 3); const pages = C.pages(g);
        assert.deepEqual(pages.map(x => x.d), [1, 2, 3]); assert.ok(pages.every(x => ['printemps', 'ete', 'automne', 'hiver'].includes(x.season)));
        assert.ok(pages.some(x => x.who.some(w => w[0] === p.name && w[1] === 'creuser' && w[2] >= 1)), JSON.stringify(pages[1].who));
        assert.ok(pages[0].facts.length >= 1, 'des faits le premier jour');
        const v = g.people[2]; v.hp = 1; Object.keys(v.needs).forEach(k => { v.needs[k] = 0; }); for (let i = 0; i < 6 && v.hp > 0; i++) B.run(g, 60);
        assert.equal(v.hp, 0); const d = B.dayOf(g.t); days(g, 1);
        assert.ok(C.pages(g).find(x => x.d === d).deaths.includes(v.name), 'la mort est dans la page du jour');
        const h = B.check(JSON.parse(JSON.stringify(g))); assert.equal(C.pages(h).length, C.pages(g).length);
        assert.ok(JSON.stringify(g).length < 400000, 'la partie reste légère');
    });
    await t('🧱 agrandir : 3 places de plus au plus, le coût monte, on y construit et déplace, relu d’un fichier ; ↶ défaire rend les matériaux', () => {
        const g = game(); fill(g);
        const c1 = C.growCost(g, 0); assert.ok(C.grow(g, 0).ok); const c2 = C.growCost(g, 0); assert.ok(c2.bois > c1.bois);
        assert.ok(C.grow(g, 0).ok); assert.ok(C.grow(g, 0).ok); assert.equal(g.floors[0].slots.length, 9);
        assert.equal(C.grow(g, 0).ok, false, 'pas plus de 9');
        assert.ok(B.orderBuild(g, 'toilettes', 0, 8).ok, 'on construit sur la 9e place');
        assert.ok(B.moveItem(g, 0, 0, 0, 7).ok); assert.equal(g.floors[0].slots[7], 'radio');
        const h = B.check(JSON.parse(JSON.stringify(g))); assert.equal(h.floors[0].slots.length, 9); assert.equal(h.builds.some(b => b.si === 8), true);
        const k = game(); fill(k); const before = k.res.bois, r = C.grow(k, 0); assert.ok(C.ungrow(k, 0, r.cost)); assert.equal(k.floors[0].slots.length, 6); assert.equal(k.res.bois, before);
        const off = game({opt: {agrandir: false}}); fill(off); assert.equal(C.grow(off, 0).ok, false, 'option éteinte');
        const poor = game(); B.RES_KEYS.forEach(x => { poor.res[x] = 0; }); assert.match(C.grow(poor, 0).err, /matériaux/);
    });
    await t('↔ Alt + flèches : déplacer d’une place, d’un étage à l’autre ; pas hors du bunker', () => {
        const g = game(); g.floors.push({slots: Array(6).fill(null)});
        const r = C.nudge(g, 0, 2, 'right'); assert.ok(r.ok); assert.deepEqual(r.to, [0, 3]); assert.equal(g.floors[0].slots[3], 'atelier');
        assert.ok(C.nudge(g, 0, 3, 'down').ok); assert.equal(g.floors[1].slots[3], 'atelier');
        assert.equal(C.nudge(g, 1, 3, 'down').ok, false); assert.equal(C.nudge(g, 0, 0, 'left').ok, false);
    });
    await t('🌙 tranquille : pas de pillards, pas de séisme ni d’incendie, personne ne meurt de faim… mais on s’éteint de vieillesse', () => {
        const g = game({diff: 'tranquille', opt: {feu: true, meteo: true}}); g.t += 1440 * 4; let raids = 0;
        for (let i = 0; i < 1500; i++) { g.visit = null; B.run(g, 60); if (g.visit?.k === 'pillards') raids++; g.people.forEach(p => { p.hp = Math.max(p.hp, 50); }); }
        assert.equal(raids, 0); assert.equal(g.stats.fires || 0, 0);
        B.startEvent(g, 'seisme'); assert.notEqual(g.event?.k, 'seisme'); B.startEvent(g, 'canicule'); assert.equal(g.event?.k, 'canicule');
        g.event = null; const p = g.people[0]; p.hp = 5; Object.keys(p.needs).forEach(k => { p.needs[k] = 0; }); for (let i = 0; i < 48; i++) { Object.keys(p.needs).forEach(k => { p.needs[k] = 0; }); B.run(g, 60); }
        assert.ok(p.hp >= 1, 'vivant malgré la faim');
        g.opt.age = true; p.age = 200; B.aging(g); assert.equal(p.hp, 0, 'la vieillesse, oui');
        assert.ok(g.log.some(l => /🐦|🌈|🧺|🎶|🌼|🫖/.test(l.txt)), 'des petits bonheurs');
        const n = game(); n.t += 1440 * 4; let r2 = 0; for (let i = 0; i < 1500 && !r2; i++) { n.visit = null; B.run(n, 60); if (n.visit?.k === 'pillards') r2++; keepAlive(n); } assert.ok(r2 > 0, 'en normal, il y en a');
    });
    await t('🏘️ le grand départ : la liste de ce qu’il faut ; prêt → la fin heureuse, le récit, le bilan, la dernière page', () => {
        const g = game(); assert.equal(C.departReady(g), false); assert.equal(C.depart(g).ok, false);
        g.t += 1440 * 21; fill(g); g.res.nourriture = 60; g.res.eau = 60; g.res.plantes = 10; g.tools = ['pelle', 'scie', 'trousse'].filter(k => B.TOOLS[k]).concat(Object.keys(B.TOOLS)).slice(0, 3);
        days(g, 1); assert.ok(g.log.some(l => /Vous êtes prêts/.test(l.txt)), 'le journal prévient');
        assert.ok(C.departReady(g), JSON.stringify(C.departNeeds(g).filter(x => !x.ok)));
        const r = C.depart(g, 'Champ-Neuf'); assert.ok(r.ok, r.err); assert.equal(g.over, true); assert.equal(r.depart.name, 'Champ-Neuf'); assert.equal(r.depart.pop, 3);
        const story = C.departStory(g).join(' '); assert.match(story, /Champ-Neuf/); assert.match(story, /Tulle/);
        assert.equal(C.pages(g).slice(-1)[0].end, 'depart');
        assert.equal(C.depart(g).ok, false, 'une seule fois');
        const h = B.check(JSON.parse(JSON.stringify(g))); assert.equal(h.plusC.depart.name, 'Champ-Neuf'); assert.equal(h.over, true);
        const off = game({opt: {depart: false}}); off.t += 1440 * 21; fill(off); off.tools = Object.keys(B.TOOLS).slice(0, 3); assert.equal(C.depart(off).ok, false);
    });
    await t('🎁 héritage : un objet, un plan, un savoir, un objet du coffre — dans la partie suivante ; « consumed » une fois servi', () => {
        const g = game({coffre: [{title: 'La hache du grand-père'}]}); fill(g); g.floors[0].slots[3] = 'toilettes'; g.people[0].sk.soigner = 1.8;
        const ch = C.heritageChoices(g); ['coffre', 'objet', 'savoir'].forEach(k => assert.ok(ch.some(x => x.kind === k), k));
        const n1 = game({heritage: {kind: 'objet', k: 'radio', title: 'x'}}); assert.ok(!n1.log.some(l => /Héritage/.test(l.txt)), 'pas un objet fixe');
        const toil = game({heritage: {kind: 'objet', k: 'toilettes', title: 'Toilettes'}}); assert.equal(toil.floors[0].slots[3], 'toilettes');
        const pl = B.FOUND_PLANS.find(k => B.itemOk(toil, k)); const n2 = game({heritage: {kind: 'plan', k: pl, title: 'x'}}); assert.ok(n2.plans.includes(pl));
        const n3 = game({heritage: {kind: 'savoir', k: 'soigner', title: 'Soigner'}}); assert.ok(n3.people[0].sk.soigner >= 1.35);
        const n4 = game({heritage: {kind: 'coffre', k: 'semence', title: 'Graines de la grand-mère'}}); assert.ok(n4.coffre.some(c => c.bonus === 'semence'));
        const pl0 = n4.res.plantes; days(n4, 1); assert.ok(n4.res.plantes >= pl0 + 1 - 0.01 || n4.res.plantes >= B.cap(n4, 'plantes') - 1);
        let used = 0; C.pending = () => ({kind: 'savoir', k: 'reparer', title: 'Réparer'}); C.consumed = () => { used++; };
        const n5 = game(); assert.equal(used, 1); assert.equal(n5.plusC.heritage.k, 'reparer');
        const n6 = game({opt: {heritage: false}}); assert.equal(used, 1, 'option éteinte : rien'); assert.equal(n6.plusC.heritage, null);
        delete C.pending; delete C.consumed;
    });
    await t('👨‍👩‍👧 générations : l’enfant apprend, prend la relève, la lignée garde les morts ; une génération qui s’éteint est dite', () => {
        const g = game({opt: {age: true}}); fill(g); const chief = C.chief(g); assert.equal(chief.id, g.people[0].id);
        chief.sk.construire = 2;
        const kid = JSON.parse(JSON.stringify(g.people[1])); Object.assign(kid, {id: 'h90', name: 'Petit MAZAUD', parents: [chief.id], baby: false, child: true, age: 10, me: false, sk: Object.fromEntries(B.SKILL_KEYS.map(k => [k, 1])), kin: [chief.id], spouses: []});
        g.people.push(kid); days(g, 3); assert.ok(kid.sk.construire > 1, 'il apprend auprès de son parent');
        assert.equal(C.genOf(g, kid), 2);
        kid.child = false; kid.age = 20; chief.hp = 0; B.run(g, 10);
        assert.equal(C.chief(g).id, 'h90', 'l’enfant prend la relève'); assert.ok(g.log.some(l => /prend la relève/.test(l.txt)));
        g.people.filter(p => p.id !== 'h90').forEach(p => { p.hp = 0; }); days(g, 1);
        assert.ok(g.log.some(l => /génération 1 s’est éteinte/.test(l.txt)), 'la génération 1 s’éteint, la 2 tient');
        assert.ok(B.alive(g).length === 1 && !g.over, 'la partie continue');
        assert.ok(Object.keys(g.plusC.line).length >= 4, 'la lignée garde tout le monde');
        // la liste des habitants reste courte : les morts sortent, la lignée les garde
        for (let i = 0; i < 6; i++) g.people.push({...JSON.parse(JSON.stringify(kid)), id: 'z' + i, name: 'Mort ' + i, hp: 0, parents: []});
        days(g, 1); assert.ok(g.people.length <= 8, `${g.people.length} habitants`); assert.ok(g.plusC.line.z0, 'Mort 0 reste dans la lignée');
    });

    if (process.env.NODE_ONLY) { console.log(failures ? `✗ ${failures} échec(s)` : '✓ bunker C (moteur) : tout va bien'); process.exit(failures ? 1 : 0); }

    /* ═════ 2. Navigateur ═════ */
    let pw; try { pw = require('/opt/node22/lib/node_modules/playwright'); } catch (_) { try { pw = require('playwright'); } catch (__) { console.log('  (Playwright absent : test navigateur sauté)'); process.exit(failures ? 1 : 0); } }
    const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
    const appRoot = path.resolve(__dirname, '..'), phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-bunkerC-')), env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $p = db(); $p->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute(['Jean', 'VALOMBRE', 'male', 'deceased']); echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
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
        await ctx.addInitScript(l => { try { if (!sessionStorage.getItem('c-set')) { if (l) localStorage.setItem('lcnda-langue', l); sessionStorage.setItem('c-set', '1'); } } catch (_) {} }, lang);
        const page = await ctx.newPage(), tag = `${lang || 'fr'} ${w}px`;
        page.on('pageerror', e => errors.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|tile\.openstreetmap|nominatim/.test(m.text())) errors.push(`${tag} console : ${m.text()}`); });
        page.on('request', q => { if (q.method() !== 'GET' && /bunker/i.test(q.postData() || '')) leaks.push(q.url()); });
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openBunker && window.LCNDA_BUNKER?.plusC?.ui, null, {timeout: 30000});
        return page;
    };
    const startGame = async (page, {diff = 'tranquille'} = {}) => {
        if (!await page.$('[data-bk-new]')) { await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await page.waitForTimeout(300); await page.evaluate(() => window.LCNDA_EXT.openBunker()); }
        await page.waitForSelector('[data-bk-new]');
        await page.selectOption('select[name="bk_scen"]', 'h1709'); await page.evaluate(() => { const d = document.querySelector('[data-bk-new] details'); if (d) d.open = true; });
        await page.evaluate(v => { const i = document.querySelector(`input[name="bk_diff"][value="${v}"]`); i.checked = true; }, diff); await page.click('[data-bk-new] [type=submit]'); await page.waitForSelector('.bk-game');
        await page.evaluate(() => { const g = window.LCNDA_EXT.bunkerDebug.game(); g.speed = 0; });
    };
    const advance = (page, min, prep = '') => page.evaluate(([m, p]) => { const D = window.LCNDA_EXT.bunkerDebug, g = D.game(); g.speed = 0; if (p) (new Function('g', p))(g); for (let i = 0; i < m; i += 60) { g.visit = null; g.people.forEach(x => { if (x.hp > 0) { x.hp = Math.max(x.hp, 80); Object.keys(x.needs).forEach(k => { x.needs[k] = Math.max(x.needs[k], 70); }); } }); window.LCNDA_BUNKER.run(g, 60); } D.redraw(); }, [min, prep]);
    const over = page => page.evaluate(() => { const d = document.querySelector('.bk-dlg'); return Math.max(document.documentElement.scrollWidth - innerWidth, (d?.firstElementChild?.scrollWidth || 0) - (d?.clientWidth || 0)); });
    const G = (page, fn, a) => page.evaluate(fn, a);
    const more = async (page, label) => { await page.click('[data-bk="more"]'); await page.waitForSelector('.ui-actmenu'); await page.click(`.ui-actmenu >> text=${label}`); };
    try {
        console.log('Navigateur');
        const page = await open();
        await t('accueil : les 5 interrupteurs (cochés), « 🌙 Tranquille », l’héritage de la partie d’avant rappelé', async () => {
            await G(page, () => localStorage.setItem('lcnda-bunker-heritage', JSON.stringify({keep: {kind: 'savoir', k: 'soigner', title: 'Soigner', from: 'le bunker de Jean', d: 30}, past: []})));
            await G(page, () => window.LCNDA_EXT.openBunker()); await page.waitForSelector('[data-bkc-start]');
            for (const k of ['journal', 'agrandir', 'depart', 'lignee', 'heritage']) assert.equal(await page.$eval(`input[name="bk_${k}"]`, e => e.checked), true, k);
            assert.match(await page.$eval('.bkc-heirline', e => e.textContent), /Soigner/);
            assert.equal(await page.$eval('input[name="bk_diff"]', e => e.value), 'tranquille', 'la première difficulté');
            await shot(page, 'bunkerC-accueil');
        });
        await t('🎁 la partie commence avec l’héritage (puis il est consommé) ; ⚙️ Réglages : les 5 interrupteurs', async () => {
            await startGame(page);
            const info = await G(page, () => { const g = window.LCNDA_EXT.bunkerDebug.game(); return {diff: g.diff, opt: g.opt, log: g.log.map(l => l.txt).join('\n'), keep: JSON.parse(localStorage.getItem('lcnda-bunker-heritage')).keep}; });
            assert.equal(info.diff, 'tranquille'); assert.ok(info.opt.journal && info.opt.lignee && info.opt.heritage); assert.match(info.log, /🎁 Héritage/); assert.equal(info.keep, null);
            await page.click('[data-bk="tab"][data-v="regl"]'); await page.waitForSelector('[data-bk-opt="journal"]');
            for (const k of ['journal', 'agrandir', 'depart', 'lignee', 'heritage']) assert.ok(await page.$eval(`[data-bk-opt="${k}"]`, e => e.checked && !!e.closest('.ui-toggle')), k);
            await page.click('[data-bk-opt="agrandir"]'); assert.equal(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().opt.agrandir), false, 'se coupe');
            assert.equal(await page.$('.bkc-grow'), null, 'plus de ＋ au bout des étages');
            await page.click('[data-bk-opt="agrandir"]'); await page.waitForSelector('.bkc-grow');
        });
        await t('🧱 « ＋ une place » agrandit l’étage, « ↶ Annuler » le défait', async () => {
            await G(page, () => { const g = window.LCNDA_EXT.bunkerDebug.game(); window.LCNDA_BUNKER.RES_KEYS.forEach(r => { g.res[r] = Math.min(60, window.LCNDA_BUNKER.cap(g, r)); }); window.LCNDA_EXT.bunkerDebug.redraw(); });
            await page.click('.bkc-grow[data-f="0"]'); await page.waitForTimeout(150);
            assert.equal(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().floors[0].slots.length), 7);
            assert.equal(await page.$$eval('.bk-floor:first-child .bk-slot[data-bk="slot"]', l => l.length), 7);
            await shot(page, 'bunkerC-agrandi');
            await page.click('text=↶ Annuler'); await page.waitForTimeout(200);
            assert.equal(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().floors[0].slots.length), 6);
            await page.click('.bkc-grow[data-f="0"]'); await page.waitForTimeout(150);
        });
        await t('↔ Alt + → sur une installation : elle change de place, et garde le focus', async () => {
            await page.focus('.bk-slot[data-f="0"][data-s="2"]'); await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(150);
            assert.equal(await G(page, () => window.LCNDA_EXT.bunkerDebug.game().floors[0].slots[3]), 'atelier');
            assert.deepEqual(await G(page, () => [document.activeElement?.dataset?.f, document.activeElement?.dataset?.s]), ['0', '3']);
        });
        await t('📖 journal de bord : ⋯ → les pages, ← → pour tourner, imprimer, 📐 atelier de mise en page', async () => {
            await advance(page, 1440 * 3);
            await more(page, 'Journal de bord'); await page.waitForSelector('.bkc-journal .bkc-page');
            const n = await G(page, () => window.LCNDA_EXT.bunkerDebug.game().plusC.pages.length); assert.ok(n >= 3);
            assert.match(await page.$eval('.bkc-page header', e => e.textContent), new RegExp(`Jour ${n}`));
            await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(100);
            assert.match(await page.$eval('.bkc-page header', e => e.textContent), new RegExp(`Jour ${n - 1}`));
            assert.ok(await page.$('[data-bkc="jprint"]')); assert.ok(await page.$('[data-bkc="jlayout"]'), 'le bouton de l’atelier de mise en page');
            await shot(page, 'bunkerC-journal-1440');
            await page.click('.bkc-journal [data-bk="gzclose"]');
        });
        await t('🌳 la lignée : l’arbre, le chef 👑 ; dans l’onglet Famille aussi', async () => {
            await more(page, 'La lignée du bunker'); await page.waitForSelector('.bkc-tree .bkc-node');
            assert.ok(await page.$('.bkc-node.is-chief')); await shot(page, 'bunkerC-lignee');
            await page.click('.bkc-line [data-bk="gzclose"]');
            await page.click('[data-bk="tab"][data-v="famille"]'); await page.waitForSelector('.bkc-famtools [data-bkc="line"]');
        });
        await t('🏘️ le grand départ : la liste, puis partir → l’écran de fin (récit, bilan) ; 🎁 garder une chose (localStorage)', async () => {
            await more(page, 'Le grand départ'); await page.waitForSelector('.bkc-depart');
            assert.equal(await page.$eval('[data-bkc="departgo"]', b => b.disabled), true, 'pas encore prêts');
            await page.click('.bkc-depart [data-bk="gzclose"]');
            await advance(page, 60, "g.t += 1440 * 20; const B = window.LCNDA_BUNKER; B.RES_KEYS.forEach(r => { g.res[r] = Math.min(60, B.cap(g, r)); }); g.res.nourriture = Math.min(60, B.cap(g, 'nourriture')); g.tools = Object.keys(B.TOOLS).slice(0, 3); g.people.forEach(p => { p.where = 'base'; p.exp = null; });");
            await more(page, 'Le grand départ'); await page.waitForSelector('.bkc-depart');
            assert.equal(await page.$eval('[data-bkc="departgo"]', b => b.disabled), false, await page.$eval('.bkc-needs', e => e.textContent));
            await page.fill('[data-bkc-vname]', 'Val-Joli'); await page.click('[data-bkc="departgo"]'); await page.waitForSelector('.bkc-end');
            assert.match(await page.$eval('.bkc-end', e => e.textContent), /Val-Joli.*Le bilan/s);
            await shot(page, 'bunkerC-fin-1440');
            await page.click('.bkc-end [data-bkc="heir"]'); await page.waitForSelector('.bkc-heir [data-bkc="heirpick"]');
            await page.click('.bkc-heir [data-bkc="heirpick"] >> nth=0'); await page.waitForTimeout(150);
            const keep = await G(page, () => JSON.parse(localStorage.getItem('lcnda-bunker-heritage')).keep); assert.ok(keep && keep.title, JSON.stringify(keep));
            assert.equal(await G(page, () => Object.keys(localStorage).filter(k => /^genealogie-.*(bunker|heritage)/.test(k)).length), 0, 'pas une clé recopiée dans la base');
            await page.click('.bkc-heir [data-bk="gzclose"]');
            assert.match(await page.$eval('.bk-over', e => e.textContent), /Val-Joli/);
        });
        await t('390 px clair puis sombre : accueil, partie, journal, fin sans débordement', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const dark of [false, true]) {
                if (dark) await G(page, () => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); });
                await startGame(page); assert.ok(await over(page) <= 1, `partie : ${await over(page)}px`);
                await advance(page, 1440 * 2, "const B = window.LCNDA_BUNKER; B.RES_KEYS.forEach(r => { g.res[r] = Math.min(60, B.cap(g, r)); }); window.LCNDA_BUNKER.plusC.grow(g, 0); window.LCNDA_BUNKER.plusC.grow(g, 0);");
                assert.ok(await over(page) <= 1, `étage agrandi : ${await over(page)}px`); await shot(page, `bunkerC-partie-390${dark ? '-sombre' : ''}`);
                await more(page, 'Journal de bord'); await page.waitForSelector('.bkc-page'); assert.ok(await over(page) <= 1, `journal : ${await over(page)}px`); await shot(page, `bunkerC-journal-390${dark ? '-sombre' : ''}`);
                await page.click('.bkc-journal [data-bk="gzclose"]');
                await more(page, 'La lignée du bunker'); await page.waitForSelector('.bkc-tree'); assert.ok(await over(page) <= 1, `lignée : ${await over(page)}px`);
                if (dark) assert.notEqual(await page.$eval('.bkc-line', e => getComputedStyle(e).backgroundColor), 'rgb(255, 255, 255)', 'le panneau suit le mode sombre');
                await page.click('.bkc-line [data-bk="gzclose"]');
            }
        });
        await t('📐 « Améliorer dans l’atelier de mise en page » : le bunker se ferme, l’atelier s’ouvre avec le journal', async () => {
            await page.setViewportSize({width: 1440, height: 900});
            await more(page, 'Journal de bord'); await page.waitForSelector('[data-bkc="jlayout"]'); await page.click('[data-bkc="jlayout"]');
            await page.waitForFunction(() => !document.querySelector('dialog.bk-dlg'), null, {timeout: 5000});
            await page.waitForTimeout(1500); await shot(page, 'bunkerC-atelier');
            assert.ok(await G(page, () => /Journal de bord/.test(document.body.innerText)), 'le titre du livret dans l’atelier');
            await G(page, () => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });
        await page.context().close();

        const en = await open({lang: 'en'});
        await t('en anglais : accueil, réglages, journal, départ traduits', async () => {
            await en.evaluate(() => window.LCNDA_EXT.openBunker()); await en.waitForSelector('[data-bkc-start]');
            assert.match(await en.$eval('[data-bkc-start]', e => e.textContent), /Logbook.*Enlarge the bunker.*Great departure|Logbook.*Enlarge the bunker/s);
            assert.match(await en.$eval('input[name="bk_diff"][value="tranquille"] + span', e => e.textContent), /Relaxed/);
            await startGame(en); await advance(en, 1440 * 2);
            await en.click('[data-bk="tab"][data-v="regl"]'); await en.waitForSelector('[data-bk-opt="lignee"]');
            assert.match(await en.$eval('[data-bk-opt="lignee"]', e => e.closest('.bk-optl').textContent), /Several generations/);
            await more(en, 'Logbook'); await en.waitForSelector('.bkc-page'); const txt = await en.$eval('.bkc-journal', e => e.textContent);
            assert.match(txt, /Day \d/); assert.ok(!/Les faits du jour|Une journée calme|Qui a fait quoi/.test(txt), txt.slice(0, 300));
            await en.click('.bkc-journal [data-bk="gzclose"]'); await more(en, 'The great departure'); await en.waitForSelector('.bkc-needs');
            assert.match(await en.$eval('.bkc-depart', e => e.textContent), /Have held out 20 days/); await shot(en, 'bunkerC-en');
        });
        await en.context().close();

        const k = await open();
        await t('mode consultation (kiosque) : le bunker et ses ajouts marchent, rien n’est écrit sur le serveur', async () => {
            const kin = await k.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}).then(() => true, e => e.message)); assert.equal(kin, true);
            await k.goto(base); await k.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_BUNKER?.plusC?.ui, null, {timeout: 30000});
            await startGame(k); await advance(k, 1440 * 2); await more(k, 'Journal de bord'); await k.waitForSelector('.bkc-page');
            await k.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}).catch(() => null));
        });
        await k.context().close();
        await t('jamais rien du bunker envoyé au serveur', () => assert.deepEqual(leaks, []));
        await t('aucune erreur JavaScript', () => assert.deepEqual(errors, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
    console.log(failures ? `✗ ${failures} échec(s)` : '✓ bunker C : tout va bien');
    process.exit(failures ? 1 : 0);
})();
