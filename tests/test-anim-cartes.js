#!/usr/bin/env node
/* 🎞 Les trois cartes animées (heritage-anim-cartes.js, heritage-diagram-cartes-anim.js, lib/anim_cartes.php) :
 *   🌠 glowtrails « Traînées lumineuses », 🏡 settlemap « La famille s'installe », 📊 map2bar « De la carte à la barre ».
 * 1. Sans navigateur (Node, un faux canevas) : chaque scène dessine t = 0, ½, 1 sans erreur ; les parts de la barre font 100 ;
 *    le compteur de foyers = les foyers installés jusqu'à l'année montrée ; au plus 3 000 traînées (et le message honnête).
 * 2. Dans l'app (serveur PHP, base de test) : api.php?action=anim_cartes sans vivant ni fiche confidentielle (et pas de nom de personne),
 *    GET seulement ; le Studio s'ouvre sur chaque scène ; une couleur, une police et une taille changées restent après
 *    « ↻ Refaire avec les données » ; les diagrammes (exemple, ▶ Aperçu, 🎞 Animer) ; 390 px sans débordement ;
 *    le mode consultation (kiosque) : rien de caché, le Studio en lecture seule.
 * Familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-anim-cartes.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ═════ 1. Node : le moteur seul ═════ */
async function nodePart() {
    global.window = global;
    require('../assets/js/heritage-anim-render.js'); require('../assets/js/heritage-anim-fx.js');
    const AC = require('../assets/js/heritage-anim-cartes.js');
    const R = window.LCNDA_EXT.animRender;
    const mock = () => {
        const calls = {n: 0, texts: []};
        return new Proxy({}, {get: (o, k) => {
            if (k === '__calls') return calls; if (k in o) return o[k];
            if (k === 'measureText') return s => ({width: String(s).length * 7});
            if (k === 'canvas') return {width: 640, height: 360};
            if (k === 'getImageData') return () => ({data: new Uint8ClampedArray(4)});
            if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop() {}});
            if (k === 'fillText' || k === 'strokeText') return (s, ...a) => { calls.n++; calls.texts.push(String(s)); };
            return () => { calls.n++; };
        }, set: (o, k, v) => { o[k] = v; return true; }});
    };
    const scene = (type, extra = {}) => ({id: 'n-' + type + Math.random(), type, ...AC.TYPES[type].make({}), src: 'sample', dur: 10, ...extra});

    await t('Node : les trois sortes sont rangées (ext.animSceneTypes) avec leurs éléments et leurs paramètres qui varient (◆)', async () => {
        for (const k of ['glowtrails', 'settlemap', 'map2bar']) {
            const x = window.LCNDA_EXT.animSceneTypes[k]; assert.ok(x && x.make && x.draw && x.prepare, k);
            assert.ok(x.elements().some(e => e.key === 'title'), k + ' : le titre est un élément réglable');
            assert.ok(x.animParams.length >= 2, k + ' : des paramètres qui varient dans le temps');
        }
    });
    await t('Node : chaque scène dessine à t = 0, ½, 1 sans erreur (exemple), l’année avance', async () => {
        for (const k of ['glowtrails', 'settlemap', 'map2bar']) {
            const sc = scene(k), years = [];
            for (const f of [0, .5, 1]) { const g = mock(); const info = await R.drawFrame(g, {scenes: [sc], bg: '#000'}, f * sc.dur, 640, 360); assert.ok(g.__calls.n > 10, `${k} t=${f} : dessiné`); years.push(info?.year); }
            assert.ok(years.every(Number.isFinite), k + ' : années ' + years); assert.ok(years[0] < years[1] && years[1] < years[2], k + ' : ' + years);
        }
    });
    await t('Node : 📊 la barre — les parts font 100 (plus de 8 catégories : « Autre »), et la dernière image montre la barre entière', async () => {
        const d = AC.sampleData('map2bar'), C0 = AC.core.catsOf(d, []);
        assert.equal(C0.list.reduce((a, c) => a + c.pct, 0), 100, JSON.stringify(C0.list.map(c => c.pct)));
        const places = {}, rows = []; for (let i = 0; i < 12; i++) { places['p' + i] = ['L' + i, 45 + i / 10, 1 + i / 10]; for (let j = 0; j <= i; j++) rows.push(['p' + i, 1800 + j, 'c' + i]); }
        const C1 = AC.core.catsOf({rows, places, cats: []}, []);
        assert.ok(C1.list.length <= AC.MAXCAT, 'au plus 8'); assert.equal(C1.list[C1.list.length - 1].key, '__autre');
        assert.equal(C1.list.reduce((a, c) => a + c.pct, 0), 100); assert.equal(C1.total, rows.length);
        assert.deepEqual(AC.core.shares([1, 1, 1]).reduce((a, b) => a + b, 0), 100);
        const sc = scene('map2bar'); const g = mock(); await R.drawFrame(g, {scenes: [sc], bg: '#000'}, sc.dur, 640, 360);
        const pct = AC.core.catsOf(d, []).list.map(c => c.pct + ' %'); assert.ok(pct.every(p => g.__calls.texts.some(x => x.includes(p))), 'la légende donne chaque % : ' + g.__calls.texts.join(' | '));
    });
    await t('Node : 🏡 le compteur = les foyers installés jusqu’à l’année montrée', async () => {
        const homes = AC.core.homesOf(AC.sampleData('settlemap'), 'far'); assert.ok(homes.length >= 5);
        const sc = scene('settlemap');
        for (const f of [.3, .6, 1]) {
            const g = mock(); const info = await R.drawFrame(g, {scenes: [sc], bg: '#000'}, f * sc.dur, 640, 360);
            const Y = Math.floor(info.year), n = homes.filter(h => h.y <= info.year + 1e-9).length;
            assert.equal(AC.core.homesAt(homes, info.year), n);
            assert.ok(g.__calls.texts.includes(String(Y)), 'l’année ' + Y); assert.ok(g.__calls.texts.some(x => x === `${n} foyers` || x === `${n} foyer`), `« ${n} foyers » en ${Y} : ` + g.__calls.texts.join(' | '));
        }
    });
    await t('Node : 🌠 au plus 3 000 traînées, prises sur toute la période, avec un message honnête', async () => {
        const rows = []; for (let i = 0; i < 9000; i++) rows.push({a: 'A', alat: String(45 + (i % 50) / 100), alon: '1.7', b: 'B', blat: '48.8', blon: String(2 + (i % 30) / 100), year: String(1700 + Math.floor(i / 45)), kind: i % 2 ? 'g' : 'l'});
        const d = AC.fromSpec('glowtrails', {kind: 'glowtrails', rows});
        const tr = AC.core.trailsOf(d, 99999); assert.equal(tr.n, 9000); assert.ok(tr.shown <= 3000 && tr.capped, String(tr.shown));
        assert.ok(tr.list[0].y <= 1701 && tr.list[tr.list.length - 1].y >= 1898, 'du début à la fin de la période');
        const sc = scene('glowtrails', {src: 'rows', rows, cap: 99999}); const st = await R.prepare(sc, 640, 360);
        assert.ok(st.trails.length <= 3000); assert.match(st.msg, /3[\s\u202f\u00a0]?000.*9[\s\u202f\u00a0]?000/);
        const g = mock(); await R.drawFrame(g, {scenes: [sc], bg: '#000'}, 5, 640, 360);
    });
    await t('Node : « ↻ Refaire » (refresh) relit les données et garde les réglages (couleur, police, taille, ordre)', async () => {
        const sc = scene('map2bar', {bg: '#123456', fontKey: 'serif', els: {title: {size: 1.7, color: '#ff0000', font: 'serif'}}, order: ['b', 'd']});
        const before = JSON.stringify({bg: sc.bg, fontKey: sc.fontKey, els: sc.els, order: sc.order});
        await R.prepare(sc, 640, 360); AC.refresh([sc]); await R.prepare(sc, 640, 360);
        assert.equal(JSON.stringify({bg: sc.bg, fontKey: sc.fontKey, els: sc.els, order: sc.order}), before);
    });
    await t('Node : une scène d’après un diagramme (sceneFromSpec) garde la recette et les réglages', async () => {
        const sc = AC.sceneFromSpec('settlemap', {kind: 'settlemap', o: {src: 'family', pop: 'anc', look: 'old', glow: .8, title: 'Les MAZAUD'}, rows: [{year: '1800', lat: '45', lon: '1'}]});
        assert.deepEqual([sc.src, sc.pop, sc.look, sc.glow, sc.title], ['family', 'anc', 'old', .8, 'Les MAZAUD']);
        const s2 = AC.sceneFromSpec('settlemap', {kind: 'settlemap', o: {}, rows: [{year: '1800', lat: '45', lon: '1'}]}, {id: 7, name: 'x'}); assert.deepEqual([s2.src, s2.dgId], ['diagram', 7]);
        const s3 = AC.sceneFromSpec('settlemap', {kind: 'settlemap', o: {}, rows: [{year: '1800', lat: '45', lon: '1'}]}); assert.equal(s3.src, 'rows');
    });
    delete global.window;
}

/* ═════ 2. Dans l'app ═════ */
async function appPart() {
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-acm-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // lieux 5 et 6 : seulement la personne vivante ; 7 et 8 : seulement la fiche confidentielle
    const out = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Naves',45.31,1.75),(3,'Paris',48.86,2.35),(4,'Lyon',45.76,4.84),(5,'Brive',45.16,1.53),(6,'Ussel',45.55,2.31),(7,'Égletons',45.41,2.05),(8,'Uzerche',45.42,1.56)");
$P = [[1,'Pierre','MAZAUD','male','deceased',1750,1,1810,2,0],[2,'Marie','LACOMBE','female','deceased',1755,2,1820,2,0],[3,'Jean','MAZAUD','male','deceased',1780,2,1850,3,0],[4,'Anne','DURAND','female','deceased',1785,3,1860,4,0],
      [5,'Jean','MAZAUD','male','deceased',1810,3,1880,4,0],[6,'Louise','MAZAUD','female','deceased',1812,3,1890,4,0],[10,'Vivante','VALOMBRE','female','living',1995,5,null,null,0],[11,'Secret','DURAND','male','deceased',1850,8,1920,7,1]];
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ($P as [$id,$f,$l,$g,$ls,$b,$bp,$d,$dp,$priv]) { $ins->execute([$id,$f,$l,$g,$ls,$id === 6 ? 1 : 0,$priv]); $ev->execute([$id,$ty('birth'),$b,(string)$b,$bp]); if ($d) { $ev->execute([$id,$ty('death'),$d,(string)$d,$dp]); } }
$ev->execute([3,$ty('residence'),1805,'1805',3]); $ev->execute([10,$ty('residence'),2015,'2015',6]); $ev->execute([11,$ty('residence'),1880,'1880',7]);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,4),(3,5,NULL),(4,11,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(2,5),(2,6),(2,11),(3,10)");
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,place_id) VALUES('family',?,?,?,?,?)")->execute([2,$ty('marriage'),1808,'1808',3]);
echo json_encode(['ok' => 1]);`);
    if (!/"ok"/.test(out)) throw new Error(out);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const HIDDEN = ['5', '6', '7', '8'], SECRET = /Vivante|Secret|VALOMBRE|Brive|Ussel|Égletons|Uzerche/;
    const browser = await chromium.launch();
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|403/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animCartes && window.LCNDA_EXT?.diagramCartesAnim && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
    const api = (p, a, q = {}) => p.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, y); } catch (e) { return {error: e.message}; } }, [a, q]);
    const closeAll = p => p.evaluate(() => { window.LCNDA_EXT.__anim?.close?.(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
    const clean = async (p, label) => {
        for (const [what, q] of [['moves', {mode: 'both'}], ['moves', {mode: 'gen'}], ['homes', {}], ['bar', {by: 'event'}], ['bar', {by: 'occ'}], ['bar', {by: 'surname'}], ['bar', {by: 'side'}]]) {
            const r = await api(p, 'anim_cartes', {what, ...q}); assert.ok(!r.error, r.error);
            const keys = Object.keys(r.places || {}); assert.ok(keys.length >= 2, `${label} ${what} : des lieux (${keys})`);
            assert.ok(!keys.some(k => HIDDEN.includes(k)), `${label} ${what} ${JSON.stringify(q)} : un lieu d’un vivant ou d’une fiche confidentielle (${keys})`);
            assert.doesNotMatch(JSON.stringify(r), SECRET, `${label} ${what} : ni nom ni lieu caché`);
            assert.doesNotMatch(JSON.stringify(r), /Pierre|Marie|Jean|Anne|Louise/, `${label} ${what} : aucun prénom`);
            (r.rows || []).forEach(row => { if (what === 'moves') assert.ok(r.places[row[0]] && r.places[row[1]]); else if (what === 'homes') assert.ok(r.places[row[1]]); else assert.ok(r.places[row[0]]); });
        }
    };
    try {
        const p = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage(); watch(p);
        await p.goto(base); await ready(p);

        await t('serveur : anim_cartes — déplacements, foyers, points ; sans vivant ni fiche confidentielle ; aucun prénom', async () => {
            await clean(p, 'normal');
            const mv = await api(p, 'anim_cartes', {what: 'moves', mode: 'life'}); assert.ok(mv.rows.some(r => r[0] === 2 && r[1] === 3 && r[2] === 1805 && r[3] === 'l'), 'Jean : Naves → Paris en 1805 ' + JSON.stringify(mv.rows));
            const hm = await api(p, 'anim_cartes', {what: 'homes'}); assert.ok(hm.rows.some(r => r[0] === 1808 && r[1] === 3 && r[2] === 'k'), 'le foyer de 1808 à Paris, avec enfants ' + JSON.stringify(hm.rows));
            assert.ok(!hm.rows.some(r => r[1] === 5), 'le foyer dont le seul enfant est vivant n’est pas posé à Brive');
            const br = await api(p, 'anim_cartes', {what: 'bar', by: 'event'}); assert.deepEqual(br.cats.map(c => c[0]), ['b', 'm', 'r', 'd']);
        });
        await t('serveur : une demande farfelue reste lisible (valeurs par défaut)', async () => {
            const odd = await api(p, 'anim_cartes', {what: 'rien', mode: '<script>', pop: 'x', by: 'y'}); assert.equal(odd.what, 'moves');
        });
        await t('Studio : les trois scènes au menu « ＋ Scène » (modèles) ; chacune s’ouvre et dessine depuis la base', async () => {
            for (const k of ['glowtrails', 'settlemap', 'map2bar']) {
                await closeAll(p);
                await p.evaluate(k => window.LCNDA_EXT.openAnimStudio({scene: {type: k}}), k);
                await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
                const sc = await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0]); assert.equal(sc.type, k); assert.equal(sc.src, 'family');
                for (const f of [0, .5, 1]) await p.evaluate(f => { const A = window.LCNDA_EXT.__anim; A.t = f * A.P.data.scenes[0].dur; return A.draw(); }, f);
                let ink = 0;
                for (let i = 0; i < 40 && ink <= 50; i++) { // les personnes arrivent un peu après l'ouverture
                    if (i) { await p.waitForTimeout(300); await p.evaluate(() => window.LCNDA_EXT.__anim.draw()); }
                    ink = await p.evaluate(() => { const c = document.querySelector('.an-dlg canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n; });
                }
                assert.ok(ink > 50, k + ' : l’aperçu dessine (' + ink + ')');
                assert.ok(await p.$('.an-dlg [data-an-xt] .acm-adv'), '« ⚙️ Réglages avancés ▸ »');
                assert.ok((await p.$$('.an-dlg [data-an-xt] [data-acm-look]')).length === 3, 'trois allures');
                assert.match(await p.$eval('.an-dlg [data-an-xt]', e => e.textContent), /✓.*·.*✗/, 'une ligne « ✓ · ✗ »');
            }
            assert.deepEqual(errs, []);
        });
        await t('Studio : une couleur, une police et une taille changées restent après « ↻ Refaire avec les données » (et à la réouverture)', async () => {
            await closeAll(p);
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'settlemap'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
            await p.click('.an-dlg [data-acm-look="old"]'); await sleep(300);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].bg), '#efe3c6', 'l’allure « Ancien »');
            await p.evaluate(() => { const d = document.querySelector('.an-dlg .acm-adv'); if (d) d.open = true; });
            await p.waitForSelector('.an-dlg [data-an-f="bg"]');
            await p.evaluate(() => { const c = document.querySelector('.an-dlg [data-an-f="bg"]'); c.value = '#224466'; c.dispatchEvent(new Event('input', {bubbles: true})); c.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            await p.evaluate(() => { const s = document.querySelector('.an-dlg [data-an-f="fontKey"]'); s.value = [...s.options].map(o => o.value).find(v => v && v !== 'system' && v !== s.value) || s.options[1].value; s.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            await p.click('.an-dlg [data-an="els"]'); await p.waitForSelector('.an-dlg [data-an-el="title"]');
            await p.click('.an-dlg [data-an-el="title"]');
            await p.evaluate(() => { const r = document.querySelector('.an-dlg [data-an-elrow="title"] [data-an-ep="size"]'); r.value = '1.6'; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            await p.click('.an-dlg [data-an="elsclose"]'); await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]');
            const pick = () => p.evaluate(() => { const s = window.LCNDA_EXT.__anim.P.data.scenes[0]; return {bg: s.bg, fontKey: s.fontKey, size: s.els?.title?.size, src: s.src}; });
            const before = await pick(); assert.equal(before.bg, '#224466'); assert.ok(before.fontKey, 'une police'); assert.equal(before.size, 1.6);
            await p.click('.an-dlg [data-acm-redo]'); await sleep(800);
            assert.deepEqual(await pick(), before, 'gardés après ↻ Refaire');
            await p.evaluate(() => window.LCNDA_EXT.__anim.save()); await sleep(400);
            const id = await p.evaluate(() => window.LCNDA_EXT.__anim.P.id); assert.ok(id > 0);
            await closeAll(p);
            await p.evaluate(id => window.LCNDA_EXT.openAnimStudio({id}), id);
            await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
            assert.deepEqual(await pick(), before, 'gardés à la réouverture (les données relues)');
            assert.deepEqual(errs, []);
        });
        await t('Studio : le paramètre ◆ « Lueur » varie dans le temps (animParams), la caméra ◆ se règle', async () => {
            const prm = await p.evaluate(() => window.LCNDA_EXT.animRender.sceneParamsOf(window.LCNDA_EXT.__anim.P.data.scenes[0]).map(q => q.key));
            assert.ok(prm.includes('glow') && prm.includes('dot'), prm.join());
            await p.selectOption('.an-dlg [data-an-xt] [data-an-f="cam.mode"]', 'keys'); await sleep(300);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].cam.mode), 'keys', 'la caméra : points ◆');
            assert.ok(await p.$('.an-dlg [data-an="camkey"]'), '« 📷 Garder ce cadrage ici »');
            await closeAll(p);
        });
        await t('Diagrammes : les trois sortes (groupe Cartes), exemple dessiné en SVG valide, sans vivant', async () => {
            const r = await p.evaluate(async () => { const R0 = window.LCNDA_EXT.diagramRender, out = {};
                for (const k of ['glowtrails', 'settlemap', 'map2bar']) { const K = R0.KINDS[k]; const sp = {kind: k, ...K.sample()};
                    let svg = R0.svg(await (K.resolve ? K.resolve(sp) : sp), 900);
                    for (let i = 0; i < 40 && /data-geo-wait/.test(svg); i++) { await new Promise(r => setTimeout(r, 250)); svg = R0.svg(await (K.resolve ? K.resolve(sp) : sp), 900); }
                    out[k] = {group: K.group, map: /data-geo-map/.test(svg), kind: (svg.match(/data-acm-kind="(\w+)"/) || [])[1], xml: !new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror'), pct: (svg.match(/data-acm-pct="([^"]*)"/) || [])[1]}; }
                return out; });
            for (const k of ['glowtrails', 'settlemap', 'map2bar']) { assert.deepEqual([r[k].group, r[k].map, r[k].kind, r[k].xml], ['Cartes', true, k, true], k + ' ' + JSON.stringify(r[k])); }
            assert.equal(r.map2bar.pct.split(',').map(Number).reduce((a, b) => a + b, 0), 100, 'les parts : 100');
        });
        await t('Diagrammes : « Depuis l’app », ▶ Aperçu (le moteur du Studio), 🎞 Animer ouvre le Studio sur la scène', async () => {
            await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'glowtrails'}));
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg [data-acm-kind="glowtrails"]', {timeout: 30000, state: 'attached'});
            await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]'); await p.click('[data-cq-go]');
            await p.waitForFunction(() => !document.querySelector('[data-cq-msg]') || /✓|⚠️/.test(document.querySelector('[data-cq-msg]').textContent), null, {timeout: 20000});
            assert.match(await p.evaluate(() => document.querySelector('[data-cq-msg]')?.textContent || '✓ onglet Données'), /^✓/);
            await p.waitForFunction(() => document.querySelector('[data-dg-preview] svg [data-acm-kind]') && document.querySelector('[data-dg-preview] svg [data-geo-map]'), null, {timeout: 20000});
            await p.waitForFunction(() => /ta généalogie/.test(document.querySelector('[data-dg-preview] svg desc')?.textContent || ''), null, {timeout: 20000}); // l'aperçu montre d'abord l'exemple : on attend le dessin rempli depuis l'app
            assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), SECRET);
            await p.waitForSelector('.acm-bar-x [data-acm-play]');
            await p.click('.acm-bar-x [data-acm-play]'); await sleep(900);
            assert.equal(await p.$eval('.acm-bar-x [data-acm-play]', e => e.getAttribute('aria-pressed')), 'true');
            assert.ok(await p.$eval('.acm-bar-x canvas', c => !c.hidden && c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 !== 3 && v > 40)), 'l’aperçu dessine');
            await p.click('.acm-bar-x [data-acm-play]'); assert.equal(await p.$eval('.acm-bar-x [data-acm-play]', e => e.getAttribute('aria-pressed')), 'false', '⏸');
            await p.click('.acm-bar-x [data-acm-anim]');
            await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
            const sc = await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0]); assert.equal(sc.type, 'glowtrails'); assert.equal(sc.src, 'family', 'la recette : la base (relue)');
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
        await t('Réduire les animations : ▶ Aperçu montre la dernière image, sans mouvement', async () => {
            const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'}); const q = await ctx.newPage(); watch(q);
            await q.goto(base); await ready(q);
            await q.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'map2bar'}));
            await q.waitForSelector('dialog.h-dg-dlg[open] .acm-bar-x [data-acm-play]', {timeout: 30000});
            await q.click('.acm-bar-x [data-acm-play]'); await q.waitForFunction(() => /Mouvements réduits/.test(document.querySelector('.acm-bar-x [data-acm-st]')?.textContent || ''), null, {timeout: 10000});
            assert.equal(await q.$eval('.acm-bar-x [data-acm-play]', e => e.getAttribute('aria-pressed')), 'false');
            await ctx.close();
        });
        await t('390 px : le Studio (réglages avancés ouverts) et le diagramme ne débordent pas', async () => {
            const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}); const q = await ctx.newPage(); watch(q);
            await q.goto(base); await ready(q);
            for (const k of ['glowtrails', 'map2bar']) {
                await q.evaluate(k => window.LCNDA_EXT.openAnimStudio({scene: {type: k}}), k);
                await q.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
                await q.evaluate(() => { const d = document.querySelector('.an-dlg .acm-adv'); if (d) d.open = true; }); await sleep(300);
                const over = await q.evaluate(() => { const W = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('.an-dlg [data-an-xt] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).slice(0, 5).map(e => e.className || e.tagName); return {sw: document.documentElement.scrollWidth, W, bad}; });
                assert.ok(over.sw <= over.W + 1 && !over.bad.length, k + ' : ' + JSON.stringify(over));
                await closeAll(q);
            }
            for (const k of ['glowtrails', 'settlemap', 'map2bar']) { // « Graphique » : des points de départ tout prêts (comme test-verif-demandes)
                await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
                await q.evaluate(k => window.LCNDA_EXT.openDiagramEditor(null, {kind: k}), k);
                await q.waitForSelector('dialog[open].h-dg-dlg [data-dg-tab="app"]'); await q.click('dialog[open].h-dg-dlg [data-dg-tab="app"]');
                await q.waitForSelector('dialog[open] .h-dg-side [data-dgg]', {timeout: 8000});
                const n = await q.$eval('dialog[open] .h-dg-side [data-dgg]', s => [...s.options].filter(o => o.value && !o.disabled).length); assert.ok(n >= 2, `${k} : ${n} choix dans « Graphique »`);
                await q.selectOption('dialog[open] .h-dg-side [data-dgg]', '1'); await sleep(200);
                assert.equal(await q.$eval('dialog[open] [data-cq="pop"]', e => e.value), k === 'map2bar' ? 'all' : 'anc', k + ' : le point de départ règle le panneau');
            }
            await q.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await q.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'settlemap'}));
            await q.waitForSelector('dialog.h-dg-dlg[open] .acm-bar-x [data-acm-play]', {timeout: 30000});
            const sw = await q.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth, document.querySelector('.acm-bar-x').getBoundingClientRect().right]);
            assert.ok(sw[0] <= sw[1] + 1 && sw[2] <= sw[1] + 1, JSON.stringify(sw));
            await ctx.close();
        });
        await t('mode consultation (kiosque) : rien de caché, le Studio en lecture seule, ↻ Refaire marche', async () => {
            php(`require 'lib/bootstrap.php'; kiosk_enter(['password' => 'secret12']);`);
            await p.goto(base); await ready(p);
            await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 10000});
            await clean(p, 'kiosque');
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'glowtrails'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-acm-redo]', {timeout: 20000});
            assert.ok(await p.$eval('.an-dlg [data-an-xt]', e => [...e.querySelectorAll('[data-an-f]')].every(x => x.disabled || x.readOnly) && [...e.querySelectorAll('[data-acm-look]')].every(x => x.disabled)), 'réglages en lecture seule');
            const bg = await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].bg);
            await p.evaluate(() => document.querySelector('.an-dlg [data-acm-look="light"]').click()); await sleep(200);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].bg), bg, 'l’allure ne change pas en consultation');
            await p.click('.an-dlg [data-acm-redo]'); await sleep(500);
            assert.deepEqual(errs, []);
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    await nodePart();
    if (!process.argv.includes('--node')) await appPart();
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
