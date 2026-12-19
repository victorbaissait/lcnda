#!/usr/bin/env node
/* 🎞 Les douze scènes du Studio d'animation (assets/js/heritage-anim-scenes12.js, lib/anim_scenes12.php, api.php?action=as12_data / as12_ver) :
 *   🪭 éventail · 🕯 vies côte à côte · 🔢 points qui se rangent · 🌊 flux · 🔤 nom qui change · 📅 année des anniversaires ·
 *   📜 acte qui se lit · ✉️ lettre qui s'écrit · 🔍 du monde au village · 🧶 deux familles · 🧮 chiffres qui montent · 📰 bandeau d'histoire.
 * Dans l'app (serveur PHP, base de test, familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *   - chaque scène dessine à t = 0, ½, 1 (canevas non vide), depuis la base et depuis l'exemple, et deux fois la même image au même instant ;
 *   - ses éléments sont dans els (✎), avec les formes / traits / coins (el.opts) dans l'éditeur d'élément ;
 *   - police, couleur, taille et forme restent après « ↻ Refaire avec les données » ;
 *   - une donnée changée par l'API (base de test) change la sortie, le badge passe à « ↻ à refaire » ;
 *   - jamais un vivant ni une fiche confidentielle (normal et kiosque), le panneau en lecture seule en kiosque, GET seulement ;
 *   - 390 px sans débordement.
 *   node tests/test-anim-scenes12.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const zlib = require('zlib');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const KEYS = ['a12fan', 'a12lives', 'a12dots', 'a12flow', 'a12name', 'a12cal', 'a12act', 'a12letter', 'a12zoom', 'a12couple', 'a12count', 'a12ticker'];
const HIDDEN = /Vivant|Secret/;

/** une petite image PNG (papier et lignes d'écriture) pour l'acte et la lettre */
function png(w, h) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const ink = (y % 40 > 24 && y % 40 < 30 && x > 10 && x < w - 10 && (x >> 3) % 3); const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = ink ? 60 : 236; raw[o + 1] = ink ? 40 : 222; raw[o + 2] = ink ? 30 : 190; } }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-as12-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    fs.writeFileSync(path.join(tmp, 'media', 'acte.png'), png(400, 300)); fs.writeFileSync(path.join(tmp, 'media', 'lettre.png'), png(300, 400));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // 9 : fiche confidentielle « Secret DURAND » ; 10 : vivant « Vivant VALOMBRE », personne de départ ; l'acte 2 cite le vivant
    const out = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude,admin2_code,admin4_code,country) VALUES(1,'Aurillac',44.93,2.44,'15','15014','France'),(2,'Mauriac',45.22,2.33,'15','15120','France'),(3,'Paris',48.86,2.35,'75','75056','France'),(4,'Lyon',45.76,4.84,'69','69123','France')");
$P = [[1,'Pierre','MAZAUD','male',1750,1810,1,1],[2,'Marie','LACOMBE','female',1755,1820,2,1],[3,'Jean','MAZAUD','male',1780,1850,1,3],[4,'Anne','DURAND','female',1785,1860,3,3],
      [5,'Jean','MAZAUD','male',1810,1880,3,3],[6,'Louise','MAZAZ','female',1812,1890,3,4],[7,'Paul','DURAND','male',1840,1900,4,4],[8,'Rose','LACOMBE','female',1845,1910,2,3],[9,'Secret','DURAND','male',1850,1920,4,4],
      [10,'Vivant','VALOMBRE','male',1990,null,3,null],[11,'Guy','MAZEAU','male',1700,1760,1,1],[12,'Jeanne','VALOMBRE','female',1705,1770,2,2]];
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
foreach ($P as [$id,$f,$l,$g,$b,$d,$bp,$dp]) { $ins->execute([$id,$f,$l,$g,$id === 10 ? 'living' : 'deceased',$id === 10 ? 1 : 0, $id === 9 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,sprintf('%04d-%02d-%02d',$b,($id%12)+1,($id*3)%28+1),$bp]); if ($d) $ev->execute([$id,$ty('death'),$d,(string)$d,sprintf('%04d-%02d-%02d',$d,(($id+5)%12)+1,($id*7)%28+1),$dp]); }
$ev->execute([3,$ty('residence'),1805,'1805','1805',3]);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,4),(3,5,8),(4,11,12)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(2,5),(2,6),(3,10),(4,1)");
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([2,$ty('marriage'),1808,'1808','1808-06-14',3]);
$pdo->exec("INSERT INTO name_variants(person_id,last_name,from_year,source_note) VALUES(3,'MAZAUT',1803,'recensement')");
$pdo->exec("INSERT INTO media(id,title,media_type,filename,transcription) VALUES(1,'Baptême de Jean','image','acte.png','ligne une'),(2,'Lettre','image','lettre.png','Cher ami\nje t’écris\nadieu'),(3,'Portrait du vivant','image','vivant.png','')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(3,'person',10)");
require_once 'lib/transcriptions.php'; act_transcriptions_ensure($pdo);
$pdo->prepare("INSERT INTO act_transcriptions(id,title,kind,media_id,date_text,body,data_json) VALUES(1,'Baptême de Jean MAZAUD','bapteme',1,'1780',?,?)")->execute(["L’an mil sept cent quatre vingt\nle douze mars a été baptisé\nJean fils de Pierre MAZAUD", json_encode(['zones' => [['id'=>'a','x'=>10,'y'=>20,'w'=>300,'h'=>30,'s'=>0,'e'=>29]], 'people' => [['name'=>'Jean','person_id'=>3]]])]);
$pdo->prepare("INSERT INTO act_transcriptions(id,title,kind,media_id,date_text,body,data_json) VALUES(2,'Naissance du vivant','naissance',1,'1990','Vivant VALOMBRE',?)")->execute([json_encode(['people' => [['name'=>'Vivant','person_id'=>10]]])]);
echo json_encode(['ok' => 1]);`);
    if (!/"ok"/.test(out)) throw new Error(out);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|403|404/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animScenes12 && window.LCNDA_EXT?.animRender && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
    const api = (p, a, q = {}) => p.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, y); } catch (e) { return {error: e.message}; } }, [a, q]);
    const closeAll = p => p.evaluate(() => { window.LCNDA_EXT.__anim?.close?.(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
    /** dessine une scène hors écran à t = 0, ½, 1 : couleurs différentes, points d'encre, empreinte ; et les textes écrits (fillText) */
    const render = (p, k, extra = {}) => p.evaluate(async ([k, extra]) => {
        const X = window.LCNDA_EXT, R = X.animRender, S = X.animScenes12;
        const sc = {id: 'T' + k + Math.random(), type: k, name: k, ...S.TYPES[k].make({}), ...extra};
        const proj = {format: '16:9', bg: '#111', scenes: [sc]}, W = 480, H = 270;
        const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
        const texts = [], ft = CanvasRenderingContext2D.prototype.fillText, st0 = CanvasRenderingContext2D.prototype.strokeText;
        CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { texts.push(String(s)); return ft.call(this, s, ...a); };
        CanvasRenderingContext2D.prototype.strokeText = function (s, ...a) { texts.push(String(s)); return st0.call(this, s, ...a); };
        const frames = [];
        try {
            const T = R.totalDur(proj);
            for (const f of [0, .5, 1]) {
                await R.drawFrame(g, proj, Math.min(T - 1e-3, f * T), W, H);
                const d = g.getImageData(0, 0, W, H).data, set = new Set(); let h = 0;
                for (let i = 0; i < d.length; i += 4) { set.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; }
                frames.push({colors: set.size, hash: h});
            }
            await R.drawFrame(g, proj, .5 * T, W, H); const d2 = g.getImageData(0, 0, W, H).data; let h2 = 0; for (let i = 0; i < d2.length; i += 4) h2 = (h2 * 31 + d2[i] + d2[i + 1] * 3 + d2[i + 2] * 7) >>> 0;
            const st = await R.prepare(sc, W, H);
            return {frames, again: h2, els: R.elementsOf(sc, st).map(e => e.key), own: S.TYPES[k].elements(sc, st).map(e => ({key: e.key, opts: (e.opts || []).map(o => o.p)})), msg: st.msg || st.need || st.err || '', texts};
        } finally { CanvasRenderingContext2D.prototype.fillText = ft; CanvasRenderingContext2D.prototype.strokeText = st0; }
    }, [k, extra]);
    const FAM = k => (k === 'a12act' ? {src: 'family', actId: 1} : k === 'a12letter' ? {src: 'family', mediaId: 2} : {src: 'family'});
    const clean = async (p, label) => {
        const whats = [['fan', {}], ['lives', {}], ['people', {}], ['names', {}], ['calendar', {}], ['acts', {}], ['act', {id: 1}], ['letter', {id: 2}], ['places', {}], ['place', {}], ['tree', {}], ['couple', {}], ['stats', {}], ['life', {}], ['life', {id: 10}], ['life', {id: 9}], ['act', {id: 2}], ['letter', {id: 3}]];
        for (const [what, q] of whats) {
            const r = await api(p, 'as12_data', {what, ...q});
            assert.doesNotMatch(JSON.stringify(r), HIDDEN, `${label} ${what} ${JSON.stringify(q)} : ni vivant ni fiche confidentielle`);
            assert.doesNotMatch(JSON.stringify(r), /Personne #/, `${label} ${what} : jamais « Personne #id »`);
        }
        assert.ok((await api(p, 'as12_data', {what: 'act', id: 2})).error, `${label} : l’acte qui cite un vivant est refusé`);
        assert.ok((await api(p, 'as12_data', {what: 'letter', id: 3})).error, `${label} : l’image liée à un vivant est refusée`);
    };
    try {
        const p = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage(); watch(p);
        await p.goto(base); await ready(p);

        await t('les douze sortes sont rangées (ext.animSceneTypes) avec un modèle et une place au menu « ＋ Scène »', async () => {
            const r = await p.evaluate(K => { const X = window.LCNDA_EXT; return K.map(k => { const x = X.animSceneTypes[k]; return {k, ok: !!(x && x.make && x.prepare && x.over && x.elements && x.pane && x.refresh), icon: x?.icon, label: x?.label}; }); }, KEYS);
            r.forEach(x => { assert.ok(x.ok, x.k); assert.ok(x.icon && x.label, x.k); });
            for (const k of KEYS) { // le modèle (TEMPLATES[k], fait par le Studio) : le film s'ouvre sur la scène
                await p.evaluate(k => window.LCNDA_EXT.openAnimStudio({template: k}), k);
                await p.waitForSelector('.an-dlg [data-an-xt] [data-a12-redo]', {timeout: 20000});
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].type), k, 'modèle ' + k);
                await closeAll(p);
            }
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({})); await p.waitForSelector('.an-dlg [data-an="add"]', {timeout: 20000});
            await p.click('.an-dlg [data-an="add"]'); await sleep(400);
            const menu = await p.evaluate(() => document.body.innerText);
            r.forEach(x => assert.ok(menu.includes(x.label), 'au menu « ＋ Scène » : ' + x.label));
            await p.keyboard.press('Escape'); await closeAll(p);
        });
        await t('serveur : as12_data / as12_ver — les données de la base, sans vivant ni fiche confidentielle', async () => {
            await clean(p, 'normal');
            const nm = await api(p, 'as12_data', {what: 'names', surname: 'MAZAUD'}); assert.ok(nm.forms.some(f => f[0] === 'MAZAUT' && f[1] === 1803), JSON.stringify(nm.forms));
            const fan = await api(p, 'as12_data', {what: 'fan'}); assert.ok(fan.cells.length >= 3, 'des ancêtres'); assert.ok(!fan.rootShown, 'la personne de départ (vivante) n’est pas montrée');
            const act = await api(p, 'as12_data', {what: 'act', id: 1}); assert.equal(act.lines.length, 3); assert.deepEqual(act.lines[0].b, [10, 20, 300, 30], 'le cadre HTR de la 1re ligne'); assert.equal(act.boxed, 1);
            const v = await api(p, 'as12_data', {what: 'stats'}); assert.ok(v.ver && v.stats.people >= 8, JSON.stringify(v));
            const ver = await api(p, 'as12_ver'); assert.ok(ver.ver);
            const st = await p.evaluate(async b => { const x = await fetch(b + 'api.php?action=as12_data&what=stats', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': window.LCNDA_APP.state.csrf}, body: '{}'}); return x.status; }, base);
            assert.ok(st >= 400, 'POST refusé : ' + st);
            const odd = await api(p, 'as12_data', {what: '<script>', id: 'x'}); assert.doesNotMatch(JSON.stringify(odd), /<script>/);
        });
        await t('chaque scène dessine à t = 0, ½, 1 (canevas non vide), depuis la base et l’exemple ; même image au même instant', async () => {
            for (const k of KEYS) for (const src of ['family', 'sample']) {
                const r = await render(p, k, src === 'family' ? FAM(k) : {src});
                r.frames.forEach((f, i) => assert.ok(f.colors >= 3, `${k} ${src} t=${[0, .5, 1][i]} : ${f.colors} couleurs (${r.msg})`));
                assert.ok(new Set(r.frames.map(f => f.hash)).size >= 2, `${k} ${src} : l’image bouge (${r.msg})`);
                assert.equal(r.again, r.frames[1].hash, `${k} ${src} : même image au même instant (aperçu = export)`);
                assert.doesNotMatch(r.texts.join(' | '), HIDDEN, `${k} ${src} : aucun nom caché écrit`);
                assert.doesNotMatch(r.texts.join(' | '), /Personne #/, k);
            }
            assert.deepEqual(errs, []);
        });
        await t('les éléments de chaque scène sont dans els (✎), avec leurs options (forme, trait, coins, italique)', async () => {
            for (const k of KEYS) {
                const r = await render(p, k, FAM(k));
                assert.ok(r.own.length >= 4, k + ' : ' + r.own.map(e => e.key));
                r.own.forEach(e => assert.ok(r.els.includes(e.key), `${k} : ${e.key} dans els`));
                assert.ok(r.els.includes('title'), k + ' : le titre');
                assert.ok(r.own.some(e => e.opts.length), k + ' : au moins un élément avec des options');
            }
            const shapes = await p.evaluate(K => K.filter(k => window.LCNDA_EXT.animScenes12.TYPES[k].elements({}, {}).some(e => (e.opts || []).some(o => o.p === 'shape'))), KEYS);
            assert.ok(shapes.length >= 6, 'des formes de points réglables : ' + shapes);
        });
        await t('police, couleur, taille et forme gardées après « ↻ Refaire » ; et elles changent l’image', async () => {
            for (const k of ['a12fan', 'a12dots', 'a12count', 'a12cal']) {
                const r = await p.evaluate(async k => {
                    const X = window.LCNDA_EXT, R = X.animRender, S = X.animScenes12;
                    const sc = {id: 'R' + k, type: k, ...S.TYPES[k].make({}), src: 'family'};
                    const dotKey = S.TYPES[k].elements(sc, {}).find(e => (e.opts || []).some(o => o.p === 'shape'))?.key;
                    const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
                    const snap = async () => { await R.drawFrame(g, {scenes: [sc], bg: '#000'}, sc.dur * .9, W, H); const d = g.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; };
                    const plain = await snap();
                    sc.els = {title: {font: 'serif', color: '#ff0000', size: 1.7, italic: '1'}, ...(dotKey ? {[dotKey]: {shape: 'etoile', color: '#00ff00', size: 1.4}} : {})};
                    sc.title = 'Les MAZAUD';
                    const before = JSON.stringify(sc.els), styled = await snap();
                    S.refresh([sc]); const after1 = await snap();
                    return {dotKey, plain, styled, after1, same: JSON.stringify(sc.els) === before, els: sc.els};
                }, k);
                assert.ok(r.dotKey, k + ' : un élément avec une forme');
                assert.ok(r.same, k + ' : els gardés ' + JSON.stringify(r.els));
                assert.notEqual(r.styled, r.plain, k + ' : le style change l’image');
                assert.equal(r.after1, r.styled, k + ' : même image après ↻ Refaire (données inchangées)');
            }
        });
        await t('Studio : panneau simple (3 allures ✓/✗), « ⚙️ Réglages avancés ▸ », badge « ⛓ à jour », forme dans l’éditeur d’élément, gardée après ↻ Refaire', async () => {
            await closeAll(p);
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'a12dots'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-a12-redo]', {timeout: 20000});
            assert.equal((await p.$$('.an-dlg [data-an-xt] [data-a12-look]')).length, 3, 'trois allures');
            assert.match(await p.$eval('.an-dlg [data-an-xt]', e => e.textContent), /✓.*·.*✗/, 'une ligne « ✓ · ✗ »');
            assert.ok(await p.$('.an-dlg [data-an-xt] details.a12-adv'), '« ⚙️ Réglages avancés ▸ »');
            await p.waitForSelector('.an-dlg [data-a12-badge]', {timeout: 15000});
            assert.match(await p.$eval('.an-dlg [data-a12-badge]', e => e.textContent), /données du \d\d\/\d\d.*⛓ à jour/);
            await p.click('.an-dlg [data-a12-look="old"]'); await sleep(300);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].look), 'old');
            await p.click('.an-dlg [data-an="els"]'); await p.waitForSelector('.an-dlg [data-an-el="dots"]');
            await p.click('.an-dlg [data-an-el="dots"]');
            await p.waitForSelector('.an-dlg [data-an-elrow="dots"] select[data-an-ep="shape"]');
            await p.selectOption('.an-dlg [data-an-elrow="dots"] select[data-an-ep="shape"]', 'losange'); await sleep(300);
            await p.click('.an-dlg [data-an-el="title"]');
            await p.evaluate(() => { const r = document.querySelector('.an-dlg [data-an-elrow="title"] [data-an-ep="size"]'); r.value = '1.6'; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            await p.click('.an-dlg [data-an="elsclose"]'); await p.waitForSelector('.an-dlg [data-an-xt] [data-a12-redo]');
            const pick = () => p.evaluate(() => { const s = window.LCNDA_EXT.__anim.P.data.scenes[0]; return {shape: s.els?.dots?.shape, size: s.els?.title?.size, look: s.look, bg: s.bg}; });
            const before = await pick(); assert.equal(before.shape, 'losange'); assert.equal(Number(before.size), 1.6);
            await p.click('.an-dlg [data-a12-redo]'); await sleep(900);
            assert.deepEqual(await pick(), before, 'gardés après ↻ Refaire');
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
        await t('une donnée changée par l’API change la sortie (🧮 chiffres) et le badge passe à « ↻ à refaire »', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'a12count'}}));
            await p.waitForSelector('.an-dlg [data-a12-badge]', {timeout: 20000});
            const shot = () => p.evaluate(async () => { const X = window.LCNDA_EXT, R = X.animRender, s = X.__anim.P.data.scenes[0]; const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d'); await R.drawFrame(g, {scenes: [s], bg: '#000'}, s.dur * .95, 480, 270); const d = g.getImageData(0, 0, 480, 270).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; });
            const s0 = await api(p, 'as12_data', {what: 'stats'}), v0 = (await api(p, 'as12_ver')).ver, h0 = await shot();
            const add = await p.evaluate(async () => { try { await window.LCNDA_APP.api('save_person', {}, {method: 'POST', body: {first_name: 'Léon', last_name: 'LACOMBE', gender: 'male', living_status: 'deceased'}}); return 'ok'; } catch (e) { return e.message; } });
            assert.equal(add, 'ok');
            const s1 = await api(p, 'as12_data', {what: 'stats'}), v1 = (await api(p, 'as12_ver')).ver;
            assert.equal(s1.stats.people, s0.stats.people + 1, 'une personne de plus'); assert.notEqual(v1, v0, 'la version des données change');
            await sleep(4200); await p.evaluate(() => document.querySelector('.an-dlg [data-an-f="speed"]')?.dispatchEvent(new Event('change', {bubbles: true}))); await sleep(800);
            assert.match(await p.$eval('.an-dlg [data-a12-badge]', e => e.textContent), /↻ à refaire/, 'le badge dit que la base a changé');
            assert.equal(await shot(), h0, 'tant qu’on ne refait pas, la scène garde ses données');
            await p.click('.an-dlg [data-a12-redo]'); await sleep(900);
            assert.notEqual(await shot(), h0, '↻ Refaire : le chiffre a changé');
            assert.match(await p.$eval('.an-dlg [data-a12-badge]', e => e.textContent), /⛓ à jour/);
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
        await t('390 px : le panneau (réglages avancés ouverts) ne déborde pas', async () => {
            const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}); const q = await ctx.newPage(); watch(q);
            await q.goto(base); await ready(q);
            for (const k of ['a12fan', 'a12act', 'a12ticker']) {
                await q.evaluate(k => window.LCNDA_EXT.openAnimStudio({scene: {type: k}}), k);
                await q.waitForSelector('.an-dlg [data-an-xt] [data-a12-redo]', {timeout: 20000});
                await q.evaluate(() => { const d = document.querySelector('.an-dlg .a12-adv'); if (d) d.open = true; }); await sleep(400);
                const over = await q.evaluate(() => { const W = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('.an-dlg [data-an-xt] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).slice(0, 5).map(e => e.className || e.tagName); return {sw: document.documentElement.scrollWidth, W, bad}; });
                assert.ok(over.sw <= over.W + 1 && !over.bad.length, k + ' : ' + JSON.stringify(over));
                await closeAll(q);
            }
            await ctx.close();
        });
        await t('mode consultation (kiosque) : rien de caché, le panneau en lecture seule, ↻ Refaire marche', async () => {
            php(`require 'lib/bootstrap.php'; kiosk_enter(['password' => 'secret12']);`);
            await p.goto(base); await ready(p);
            await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 10000});
            await clean(p, 'kiosque');
            for (const k of KEYS) { const r = await render(p, k, FAM(k)); assert.doesNotMatch(r.texts.join(' | '), HIDDEN, 'kiosque ' + k); }
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'a12lives'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-a12-redo]', {timeout: 20000});
            assert.ok(await p.$eval('.an-dlg [data-an-xt]', e => [...e.querySelectorAll('[data-an-f]')].every(x => x.disabled || x.readOnly) && [...e.querySelectorAll('[data-a12-look]')].every(x => x.disabled)), 'réglages en lecture seule');
            assert.equal(await p.$('.an-dlg [data-a12-person]'), null, 'pas de choix de personne');
            const bg = await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].bg);
            await p.evaluate(() => document.querySelector('.an-dlg [data-a12-look="light"]').click()); await sleep(200);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].bg), bg, 'l’allure ne change pas en consultation');
            await p.click('.an-dlg [data-a12-redo]'); await sleep(500);
            assert.deepEqual(errs, []);
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
