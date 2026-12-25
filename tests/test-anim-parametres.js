#!/usr/bin/env node
/* 🎞 Studio d'animation : les « réglages qui bougent » des diagrammes (contrat animParams, en tête de heritage-anim-render.js).
 *  · dans Node : la valeur entre deux points ◆ (régulière, en douceur), bornes, pas, boucle (wrap), valeur qui avance seule (auto) ;
 *  · dans le navigateur (serveur PHP, base fictive MAZAUD, LACOMBE, DURAND) :
 *    🌀 anamorphose « Déformation » 0 → 100 % : deux images différentes au début et à la fin, et l'export image par image (GIF : le bon
 *    nombre d'images, qui changent) ; ✨ flux animés : les billes avancent d'une image à l'autre dans l'export, sans aucun point ;
 *    🧊 carte en 3D : l'angle de vue change le dessin ; l'écran : piste 🎚, point ◆ posé, réglé, ↶ Annuler / ↷ Rétablir, « en douceur »,
 *    enlevé ; mode consultation : rien ne se change ; toutes les nouvelles cartes (vagues 3 à 8) et les nouveaux diagrammes (nouveaux 1 à 4)
 *    font une scène du Studio dont l'image 0 se dessine ; un fond en tuiles est mis DANS le dessin (data:) ; 1440, 390 px, sombre, sans erreur.
 *   node tests/test-anim-parametres.js   (SHOT=/tmp/x pour des captures) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ═════ dans Node : les calculs ═════ */
async function nodePart() {
    global.window = global;
    const R = require('../assets/js/heritage-anim-render.js');
    global.LCNDA_EXT.diagramRender = {KINDS: {demo: {animParams: [
        {key: 'morph', label: 'Déformation', min: 0, max: 100, step: 1},
        {key: 'phase', label: 'Avancée', min: 0, max: 30, step: .02, wrap: 1, auto: {perSecond: .25}},
        {key: 'bad', min: 5, max: 1}, // mal déclaré : ignoré
    ]}}};
    await t('Node : la valeur entre deux points ◆ (régulière, en douceur), avant le premier et après le dernier', () => {
        const keys = [{t: .8, v: 100}, {t: .2, v: 0}]; // dans le désordre : triés
        const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
        near(R.paramAt(keys, 0), 0); near(R.paramAt(keys, .2), 0); near(R.paramAt(keys, .5), 50); near(R.paramAt(keys, .65), 75); near(R.paramAt(keys, 1), 100);
        const ease = [{t: 0, v: 0, e: 'ease'}, {t: 1, v: 100}];
        assert.ok(Math.abs(R.paramAt(ease, .5) - 50) < 1e-9); assert.ok(Math.abs(R.paramAt(ease, .25) - 15.625) < 1e-9, 'en douceur : lent au départ'); assert.ok(R.paramAt(ease, .25) < 25);
        assert.equal(R.paramAt([], .5, 7), 7, 'sans point : la valeur donnée');
        assert.equal(R.paramAt([{t: .5, v: 42}], .1), 42, 'un seul point : partout');
    });
    await t('Node : bornes, pas, boucle, valeur qui avance seule ; un réglage mal déclaré est ignoré ; apply par défaut (spec.o[key], copie)', () => {
        const L = R.animParamsOf({kind: 'demo'}); assert.deepEqual(L.map(p => p.key), ['morph', 'phase']);
        const [M, Ph] = L;
        assert.equal(R.paramValue(M, [{t: 0, v: 0}, {t: 1, v: 100}], .333), 33, 'arrondi au pas de 1');
        assert.equal(R.paramValue(M, [{t: 0, v: -50}, {t: 1, v: 500}], 1), 100, 'borné');
        assert.ok(Number.isNaN(R.paramValue(M, [], .5)), 'sans point : ne rien changer');
        assert.equal(R.paramValue(Ph, [], 0, 2), .5, 'auto : 2 s × 0,25 = un demi-tour'); assert.equal(R.paramValue(Ph, [], 0, 6), .5, 'auto, en boucle (1,5 tour → 0,5)');
        assert.equal(R.paramValue(Ph, [{t: 0, v: 0}, {t: 1, v: 3}], .5), .5, 'des points ◆ : 1,5 tour → 0,5');
        assert.deepEqual(R.paramValues({spec: {kind: 'demo'}, params: {morph: [{t: 0, v: 10}, {t: 1, v: 20}]}}, .5, 2), {morph: 15, phase: .5});
        const spec = {kind: 'demo', o: {a: 1}}, out = M.apply(spec, 40); assert.deepEqual(out.o, {a: 1, morph: 40}); assert.deepEqual(spec.o, {a: 1}, 'le spec reçu n’est pas touché');
        assert.deepEqual(R.animParamsOf({kind: 'inconnu'}), []);
    });
    delete global.LCNDA_EXT.diagramRender;
}

(async () => {
    await nodePart();
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-animp-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Paris',48.86,2.35)");
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,'deceased',?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[1,'Pierre','MAZAUD','male',1780,1840],[2,'Marie','LACOMBE','female',1785,1850],[3,'Jean','DURAND','male',1810,1880]] as [$id,$f,$l,$g,$b,$d]) { $ins->execute([$id,$f,$l,$g,$id === 3 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,1]); $ev->execute([$id,$ty('death'),$d,(string)$d,2]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|ERR_NAME|ERR_INTERNET/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animExport && window.LCNDA_EXT?.diagramRender?.KINDS?.anamorph && window.LCNDA_EXT?.diagramRender?.KINDS?.flowanim && window.LCNDA_APP?.state?.csrf, null, {timeout: 40000});
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.parentNode?.removeChild(d); }));
    try {
        const p = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage(); watch(p);
        await p.goto(base); await ready(p);
        // un petit outil dans la page : une image du film (le même dessin que l'export) → une empreinte de ses pixels
        await p.evaluate(() => {
            window.__frame = async (proj, tt, W = 320, H = 180) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true}); await window.LCNDA_EXT.animRender.drawFrame(g, proj, tt, W, H); const d = g.getImageData(0, 0, W, H).data; let h = 0, n = 0; const seen = new Set(); for (let i = 0; i < d.length; i += 4) { h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; if (i % 64 === 0) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); n++; } return {h, colors: seen.size}; };
            window.__diag = (kind, o = {}, params = undefined, dur = 2) => { const K = window.LCNDA_EXT.diagramRender.KINDS[kind], s0 = K.sample ? K.sample() : {}; const spec = {...s0, kind, o: {...(s0.o || {}), ...o}}; return {format: '16:9', fps: 5, bg: '#111111', scenes: [{id: 'd' + kind + Math.random().toString(36).slice(2, 6), type: 'diagram', dur, spec, cam: {mode: 'fit', keys: []}, params, captions: [], pics: []}]}; };
        });

        await t('🌀 anamorphose : « Déformation » 0 → 100 % : l’image du début n’est pas celle de la fin ; le SVG dit la déformation ; apply ne touche pas le diagramme', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, K = window.LCNDA_EXT.diagramRender.KINDS.anamorph;
                const proj = window.__diag('anamorph', {}, {morph: [{t: 0, v: 0}, {t: 1, v: 100}]});
                const sc = proj.scenes[0], a = await window.__frame(proj, 0), b = await window.__frame(proj, 1.99), a2 = await window.__frame(proj, 0);
                const s0 = await R.diagramSvgAt(sc, 320, 180, 0, 0), s1 = await R.diagramSvgAt(sc, 320, 180, 1, 2), sMid = await R.diagramSvgAt(sc, 320, 180, .5, 1);
                const before = JSON.stringify(sc.spec), out = K.animParams[0].apply(sc.spec, 30);
                return {a, b, a2, m0: /data-ana-morph="0"/.test(s0.svg), m1: /data-ana-morph="100"/.test(s1.svg), mMid: (sMid.svg.match(/data-ana-morph="(\d+)"/) || [])[1], same: before === JSON.stringify(sc.spec), applied: out.o.morph, keys: K.animParams.filter(x => x.key !== 'mapTrT').map(x => [x.key, x.min, x.max]), carres: K.animParams.some(x => x.key === 'mapTrT')};
            });
            assert.deepEqual(r.keys, [['morph', 0, 100]]); assert.ok(r.carres, '« Les petits carrés avancent » : le réglage commun à toutes les cartes');
            assert.ok(r.m0 && r.m1, 'déformation 0 au début, 100 à la fin'); assert.equal(r.mMid, '50');
            assert.notEqual(r.a.h, r.b.h, 'deux images différentes'); assert.equal(r.a.h, r.a2.h, 'la même image pour le même instant (gardée)');
            assert.ok(r.a.colors > 3 && r.b.colors > 3, 'la carte est dessinée');
            assert.ok(r.same, 'le diagramme de la scène n’est pas modifié'); assert.equal(r.applied, 30);
        });
        await t('🌀 l’export (GIF image par image) : le bon nombre d’images, qui changent avec la déformation', async () => {
            const r = await p.evaluate(async () => {
                const proj = window.__diag('anamorph', {}, {morph: [{t: 0, v: 0}, {t: 1, v: 100}]}, 2), X = window.LCNDA_EXT.animExport;
                const fps = 5, n = Math.max(1, Math.round(window.LCNDA_EXT.animRender.totalDur(proj) * fps)), hs = [];
                for (let i = 0; i < n; i++) hs.push((await window.__frame(proj, i / fps, 160, 90)).h);
                const g = await X.makeGif(proj, {W: 160, H: 90, fps});
                const bytes = new Uint8Array(await g.blob.arrayBuffer()); let frames = 0; for (let i = 0; i < bytes.length - 2; i++) if (bytes[i] === 0x21 && bytes[i + 1] === 0xF9 && bytes[i + 2] === 0x04) frames++;
                return {n, distinct: new Set(hs).size, frames, head: new TextDecoder().decode(bytes.slice(0, 6))};
            });
            assert.equal(r.n, 10); assert.equal(r.head, 'GIF89a'); assert.equal(r.frames, 10, 'une image du GIF par image du film');
            assert.ok(r.distinct >= 8, `les images changent (${r.distinct} différentes sur 10)`);
        });
        await t('✨ flux animés : sans aucun point ◆, les billes avancent d’une image à l’autre dans l’export (et reviennent : boucle)', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, proj = window.__diag('flowanim', {}, undefined, 8), sc = proj.scenes[0];
                // à la fin de la scène (les flux datés sont tous là : la scène suit aussi les années), le temps local fait avancer les billes
                const pos = async tt => { const s = await R.diagramSvgAt(sc, 320, 180, 1, tt); return [...s.svg.matchAll(/class="p8-part" cx="([\d.]+)" cy="([\d.]+)"/g)].map(m => m[1] + ',' + m[2]).join(' '); };
                const p0 = await pos(.5), p1 = await pos(.9), pLoop = await pos(4.5); // un tour = 4 s
                const f0 = await window.__frame(proj, 7.2), f1 = await window.__frame(proj, 7.6), f2 = await window.__frame(proj, 7.96);
                return {n0: p0 ? p0.split(' ').length : 0, moved: p0 !== p1, loop: p0 === pLoop, f: [f0.h, f1.h, f2.h], auto: window.LCNDA_EXT.diagramRender.KINDS.flowanim.animParams[0].auto};
            });
            assert.ok(r.n0 > 5, 'des billes sont dessinées'); assert.ok(r.moved, 'elles ont avancé'); assert.ok(r.loop, 'au bout d’un tour, elles sont revenues');
            assert.equal(new Set(r.f).size, 3, 'trois images différentes à 7,2 ; 7,6 ; 7,96 s'); assert.deepEqual(r.auto, {perSecond: .25});
        });
        await t('🧊 carte en 3D : l’angle de vue change le dessin (20° → 80°) ; la hauteur des blocs aussi', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, proj = window.__diag('map3d', {}, {tilt: [{t: 0, v: 20}, {t: 1, v: 80}], hScale: [{t: 0, v: 1}, {t: 1, v: 2.5}]}), sc = proj.scenes[0];
                const a = await window.__frame(proj, 0), b = await window.__frame(proj, 1.99), s0 = await R.diagramSvgAt(sc, 320, 180, 0, 0), s1 = await R.diagramSvgAt(sc, 320, 180, 1, 2);
                return {a: a.h, b: b.h, d: s0.svg !== s1.svg, keys: window.LCNDA_EXT.diagramRender.KINDS.map3d.animParams.map(x => x.key).filter(k => k !== 'mapTrT')};
            });
            assert.deepEqual(r.keys, ['tilt', 'hScale']); assert.ok(r.d, 'deux SVG différents'); assert.notEqual(r.a, r.b, 'deux images différentes');
        });
        await t('les autres réglages déclarés changent bien le dessin (olson, temps de trajet, carte animée, flux, typo, crêtes, semis, courbes, avant/après)', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, KS = window.LCNDA_EXT.diagramRender.KINDS, out = {};
                for (const kind of ['olsonmap', 'travelmap', 'animmap', 'flowsmap', 'typomap', 'ridgemap', 'dotdensity', 'contourmap', 'beforeafter']) {
                    const L = R.animParamsOf({kind}); if (!L.length) { out[kind] = 'aucun'; continue; }
                    const P = L[0], proj = window.__diag(kind, {}, {[P.key]: [{t: 0, v: P.min}, {t: 1, v: P.max}]}), sc = proj.scenes[0];
                    const t0 = performance.now(), a = await R.diagramSvgAt(sc, 320, 180, 0, 0), b = await R.diagramSvgAt(sc, 320, 180, 1, 2);
                    out[kind] = {key: P.key, diff: a.svg !== b.svg, ms: Math.round(performance.now() - t0), nan: /NaN/.test(a.svg + b.svg)};
                }
                return out;
            });
            Object.entries(r).forEach(([k, v]) => { assert.ok(v && v.diff, `${k} : ${JSON.stringify(v)}`); assert.ok(!v.nan, `${k} : pas de NaN`); });
            console.log('  (temps pour deux SVG, ms : ' + Object.entries(r).map(([k, v]) => `${k} ${v.ms}`).join(', ') + ')');
        });
        await t('🖼 un fond en tuiles (fond hors ligne) est mis DANS le dessin (data:), sans adresse qui sort', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, proj = window.__diag('anamorph', {mapBg: 'tile:offline'}, {morph: [{t: 0, v: 0}, {t: 1, v: 0}]}), sc = proj.scenes[0];
                const s = await R.diagramSvgAt(sc, 320, 180, 0, 0), hrefs = [...s.svg.matchAll(/<image[^>]*?href="([^"]{0,40})/g)].map(m => m[1]);
                const f = await window.__frame(proj, 0);
                return {n: hrefs.length, outside: hrefs.filter(h => !/^data:/.test(h)), colors: f.colors};
            });
            assert.ok(r.n > 0, 'des tuiles sous la carte'); assert.deepEqual(r.outside, [], 'toutes en data:'); assert.ok(r.colors > 3);
        });

        await t('l’écran : piste 🎚 « Déformation », point ◆ posé, réglé au curseur, ↶ Annuler / ↷ Rétablir, « en douceur », enlevé', async () => {
            await p.evaluate(() => { const K = window.LCNDA_EXT.diagramRender.KINDS.anamorph, s0 = K.sample(); window.LCNDA_EXT.openAnimStudio({diagram: {spec: {...s0, kind: 'anamorph'}, name: 'Anamorphose'}}); });
            await p.waitForSelector('.an-dlg [data-an-ptrk="morph"]', {timeout: 20000});
            assert.ok(await p.$('.an-dlg [data-an-pv="morph"]'), 'le curseur dans le panneau');
            const P = () => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data.scenes[0].params || {})));
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 0; return window.LCNDA_EXT.__anim.draw(); });
            await p.click('.an-dlg [data-an="pkey"][data-an-k="morph"]'); await sleep(200);
            assert.deepEqual((await P()).morph, [{t: 0, v: 100, e: 'linear'}], 'le premier point part de la déformation du diagramme (100 %)');
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 10; return window.LCNDA_EXT.__anim.draw(); }); await sleep(200);
            await p.evaluate(() => { const r = document.querySelector('.an-dlg [data-an-pv="morph"]'); r.value = '20'; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            assert.deepEqual((await P()).morph, [{t: 0, v: 100, e: 'linear'}, {t: .5, v: 20, e: 'linear'}]);
            assert.equal(await p.$$eval('.an-dlg [data-an-ptrk="morph"] .an-pkey', l => l.length), 2, 'deux ◆ sur la piste');
            assert.match(await p.$eval('.an-dlg .an-pact [data-an-pvo="morph"]', e => e.textContent), /^20 %$/);
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 5; return window.LCNDA_EXT.__anim.draw(); }); await sleep(200);
            assert.match(await p.$eval('.an-dlg .an-pact [data-an-pvo="morph"]', e => e.textContent), /^60 %$/, 'à mi-chemin : 60 %');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(250);
            assert.equal((await P()).morph.length, 1, '↶ : le second point est parti');
            await p.click('.an-dlg [data-an="redo"]'); await sleep(250);
            assert.equal((await P()).morph.length, 2, '↷ : il revient');
            await p.click('.an-dlg [data-an-pkey="morph|0"]'); await p.locator('.ui-actmenu [role=menuitem]').filter({hasText: 'en douceur'}).click(); await sleep(250);
            assert.equal((await P()).morph[0].e, 'ease');
            await p.evaluate(() => document.querySelector('.an-dlg [data-an-pkey="morph|1"]').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}))); await sleep(250);
            assert.equal((await P()).morph.length, 1, 'double-clic : enlevé');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(250); assert.equal((await P()).morph.length, 2);
            await p.evaluate(() => window.LCNDA_EXT.__anim.save()); await sleep(300);
            const id = await p.evaluate(() => window.LCNDA_EXT.__anim.P.id); assert.ok(id > 0);
            const saved = await p.evaluate(async i => (await window.LCNDA_APP.api('anim_project', {id: i})).project.data.scenes[0].params, id);
            assert.equal(saved.morph.length, 2, 'enregistré avec le film');
            if (process.env.SHOT) { await sleep(600); await p.screenshot({path: process.env.SHOT + '-1440.png'}); }
            await p.click('.an-dlg [data-an="close"]'); await sleep(300);
            global.__savedId = id;
        });
        await t('mode consultation : la piste se lit, rien ne se change (pas de bouton, curseur grisé, ◆ qui ne bouge pas)', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await p.evaluate(i => window.LCNDA_EXT.openAnimStudio({id: i}), global.__savedId);
            await p.waitForSelector('.an-dlg [data-an-ptrk="morph"] .an-pkey', {timeout: 20000});
            assert.equal(await p.$('.an-dlg [data-an="pkey"]'), null, 'pas de « ◆ Point ici »');
            assert.ok(await p.$eval('.an-dlg [data-an-pv="morph"]', e => e.disabled), 'curseur grisé');
            const before = await p.evaluate(() => JSON.stringify(window.LCNDA_EXT.__anim.P.data.scenes[0].params));
            const box = await (await p.$('.an-dlg [data-an-pkey="morph|1"]')).boundingBox();
            await p.mouse.move(box.x + 5, box.y + 5); await p.mouse.down(); await p.mouse.move(box.x + 80, box.y + 5); await p.mouse.up(); await sleep(200);
            await p.evaluate(() => document.querySelector('.an-dlg [data-an-pkey="morph|1"]').dispatchEvent(new MouseEvent('dblclick', {bubbles: true}))); await sleep(200);
            assert.equal(await p.evaluate(() => JSON.stringify(window.LCNDA_EXT.__anim.P.data.scenes[0].params)), before);
            await p.click('.an-dlg [data-an="close"]'); await sleep(300);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('toutes les nouvelles cartes (vagues 3 à 8) et les nouveaux diagrammes (nouveaux 1 à 4) : une scène du Studio, l’image 0 se dessine', async () => {
            const r = await p.evaluate(async () => {
                const X = window.LCNDA_EXT, KS = X.diagramRender.KINDS, R = X.animRender;
                const list = new Set();
                ['diagramCartesPlus3', 'diagramCartesPlus5', 'diagramCartesPlus7', 'diagramCartesPlus8', 'diagramCartesPlus9'].forEach(k => (X[k]?.KINDS || []).forEach(x => list.add(x)));
                Object.keys(X.diagramCartesPlus4?.NEW || {}).forEach(x => list.add(x)); ['anamorph', 'olsonmap', 'travelmap'].forEach(x => list.add(x));
                const carto = [...list].filter(k => KS[k]?.group === 'Cartes');
                const nouv = ['diagramNouveaux1', 'diagramNouveaux2', 'diagramNouveaux3', 'diagramNouveaux4'].flatMap(k => X[k]?.KINDS || []).filter(k => KS[k]);
                const bad = [], done = [];
                for (const kind of [...carto, ...nouv]) {
                    try {
                        const proj = window.__diag(kind, {}, undefined, 2), st = await Promise.race([R.prepare(proj.scenes[0], 320, 180), new Promise((_, ko) => setTimeout(() => ko(new Error('trop long')), 30000))]);
                        if (!st.ok) { bad.push(kind + ' : pas prêt'); continue; }
                        const s = await R.diagramSvgAt(proj.scenes[0], 320, 180, 0, 0); if (!s || !/<svg/.test(s.svg)) { bad.push(kind + ' : pas de SVG'); continue; }
                        const f = await window.__frame(proj, 0); if (f.colors < 2) { const er = new DOMParser().parseFromString(s.svg, 'image/svg+xml').querySelector('parsererror'); bad.push(kind + ' : image vide ' + (er ? er.textContent.slice(0, 160) : s.svg.slice(0, 200))); continue; }
                        if (/<image[^>]*?href="https?:/.test(s.svg)) bad.push(kind + ' : une image dehors');
                        done.push(kind);
                    } catch (e) { bad.push(kind + ' : ' + e.message); }
                }
                return {carto: carto.length, nouv: nouv.length, done: done.length, bad};
            });
            assert.ok(r.carto >= 35, `cartes : ${r.carto}`); assert.ok(r.nouv >= 20, `nouveaux : ${r.nouv}`);
            assert.deepEqual(r.bad, []); assert.equal(r.done, r.carto + r.nouv);
            console.log(`  (${r.carto} cartes, ${r.nouv} nouveaux diagrammes)`);
        });
        await t('aucune erreur JavaScript (1440 px)', async () => { assert.deepEqual(errs, []); });

        for (const [w, h, dark] of [[390, 844, false], [390, 844, true], [1440, 900, true]]) {
            await t(`${w} px${dark ? ', sombre' : ''} : le Studio avec la piste 🎚, sans défilement de côté, sans erreur`, async () => {
                const e0 = errs.length;
                const q = await (await browser.newContext({viewport: {width: w, height: h}, colorScheme: dark ? 'dark' : 'light'})).newPage(); watch(q);
                await q.goto(base); await ready(q);
                if (dark) await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.classList.add('dark'); });
                await q.evaluate(() => { const K = window.LCNDA_EXT.diagramRender.KINDS.map3d, s0 = K.sample(); window.LCNDA_EXT.openAnimStudio({diagram: {spec: {...s0, kind: 'map3d'}, name: 'En 3D'}}); });
                await q.waitForSelector('.an-dlg [data-an-ptrk="tilt"]', {timeout: 20000});
                await q.click('.an-dlg [data-an="pkey"][data-an-k="tilt"]'); await sleep(500);
                const m = await q.evaluate(() => { const d = document.querySelector('.an-dlg'), side = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1 && !e.closest('.an-scenes, .an-time-area, .an-pane, .an-view'); }).map(e => e.className || e.tagName).slice(0, 5);
                    return {doc: document.documentElement.scrollWidth, dlg: d.scrollWidth - d.clientWidth, side, keys: d.querySelectorAll('[data-an-ptrk="tilt"] .an-pkey').length}; });
                assert.ok(m.doc <= w, `page ${m.doc} px`); assert.ok(m.dlg <= 1, `Studio : ${m.dlg} px de trop`); assert.deepEqual(m.side, []); assert.equal(m.keys, 1);
                if (process.env.SHOT) await q.screenshot({path: `${process.env.SHOT}-${w}${dark ? '-sombre' : ''}.png`, fullPage: false});
                await closeAll(q); await q.close();
                assert.deepEqual(errs.slice(e0), []);
            });
        }
    } finally { await browser.close(); proc.kill(); }
    console.log(fails ? `${fails} essai(s) en échec` : 'Les réglages qui bougent marchent.');
    process.exit(fails ? 1 : 0);
})();
