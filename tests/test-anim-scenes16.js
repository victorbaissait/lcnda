#!/usr/bin/env node
/* 🎞 Les 32 scènes de plus du Studio d'animation (assets/js/heritage-anim-scenes16.js, lib/anim_scenes16.php, api.php?action=as16_data / as16_pick) :
 *   🚂 voyage · 🚶 cortège · 🏘 village · 🌗 jour de la naissance · 🕰 machine à remonter le temps · 🧩 puzzle de la preuve · 📖 album ·
 *   🖼 photo de groupe · 📮 carte postale · 🎙 voix · 💰 prix · 🧬 ADN · 🌳 arbre 3D · 🎞 générique · 📺 carton (+ modèle film muet) ·
 *   🧭 sommaire · ⏩ recherche · 🏛 musée · 📋 recensement · 🔤 prénoms · 🛡 blason · ⚔️ soldat · ⚖️ succession · 🧩 mosaïque ·
 *   💒 mariage · 🕯 veillée · 🎀 prénom transmis · 🧳 valise · 🎁 trouvailles · 🕵️ mur d'enquête · 💌 faire-part · 📚 livre.
 * Dans l'app (serveur PHP, base de test, familles fictives MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *   - chaque scène dessine à t = 0, ½, 1 (canevas non vide), depuis la base et depuis l'exemple, et deux fois la même image au même instant ;
 *   - ses éléments sont dans els (✎), avec la forme / l'italique (el.opts) dans l'éditeur d'élément ;
 *   - police, couleur, taille et forme restent après « ↻ Refaire avec les données » ;
 *   - une donnée changée dans la base change la sortie après « ↻ Refaire », le badge passe à « ↻ à refaire » ;
 *   - jamais un vivant ni une fiche confidentielle (le nom seul d'un vivant dans le bandeau de la photo de groupe ; rien en kiosque) ;
 *   - 390 px sans débordement.
 *   flock …/browser.lock node tests/test-anim-scenes16.js */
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
const KEYS = ['voyage16', 'cortege16', 'village16', 'naissance16', 'remonte16', 'preuve16', 'album16', 'groupe16', 'postale16', 'voix16', 'prix16', 'adn16', 'arbre3d16', 'generique16', 'intertitre16', 'sommaire16',
    'recherche16', 'musee16', 'recensement16', 'prenoms16', 'blason16', 'soldat16', 'succession16', 'mosaique16', 'mariage16', 'veillee16', 'parrain16', 'valise16', 'trouvailles16', 'mur16', 'fairepart16', 'livre16'];
const KINDS = ['voyage', 'cortege', 'village', 'naissance', 'timemachine', 'preuve', 'album', 'groupphoto', 'postcard', 'voix', 'adn', 'tree3d', 'credits', 'recherche', 'musee', 'recensement', 'prenoms', 'blason',
    'soldat', 'succession', 'mosaique', 'mariage', 'veillee', 'prenomtransmis', 'valise', 'trouvailles', 'mur', 'fairepart', 'livre'];
const SECRET = /Secret|secret\.png|carnet secret/;
const LIVING = /Vivant/;

/** une petite image PNG (dégradé, deux tons) */
function png(w, h, k = 0) {
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (x * 255 / w + k * 60) & 255; raw[o + 1] = (y * 255 / h) & 255; raw[o + 2] = ((x + y + k * 40) % 200) + 40; } }
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-as16-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    ['noce', 'secret', 'portrait', 'recto', 'verso', 'objet'].forEach((n, i) => fs.writeFileSync(path.join(tmp, 'media', n + '.png'), png(160, 120, i)));
    fs.writeFileSync(path.join(tmp, 'media', 'voix.mp3'), Buffer.alloc(64));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // 9 : fiche confidentielle « Secret DURAND » ; 10 : vivant « Vivant VALOMBRE », personne de départ (petit-fils de 3 et 4, arrière-petit-fils de 1 et 2)
    const out = php(String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude,country) VALUES(1,'Aurillac',44.93,2.44,'France'),(2,'Mauriac',45.22,2.33,'France'),(3,'Paris',48.86,2.35,'France'),(4,'Lyon',45.76,4.84,'France')");
$P = [[1,'Pierre','MAZAUD','male',1750,1810,1,1],[2,'Marie','LACOMBE','female',1755,1820,2,1],[3,'Jean','MAZAUD','male',1780,1850,1,3],[4,'Anne','DURAND','female',1785,1860,3,3],
      [5,'Jean','MAZAUD','male',1810,1880,3,4],[6,'Louise','MAZAUD','female',1812,1890,3,4],[7,'Paul','DURAND','male',1890,1958,4,4],[8,'Rose','LACOMBE','female',1845,1910,2,3],[9,'Secret','DURAND','male',1850,1920,4,4],
      [10,'Vivant','VALOMBRE','male',1990,null,3,null],[11,'Guy','MAZAUD','male',1700,1760,1,1],[12,'Jeanne','VALOMBRE','female',1705,1770,2,2]];
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
$birth = [];
foreach ($P as [$id,$f,$l,$g,$b,$d,$bp,$dp]) { $ins->execute([$id,$f,$l,$g,$id === 10 ? 'living' : 'deceased',$id === 10 ? 1 : 0, $id === 9 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,sprintf('%04d-%02d-%02d',$b,($id%12)+1,($id*3)%28+1),$bp]); $birth[$id] = (int) $pdo->lastInsertId(); if ($d) $ev->execute([$id,$ty('death'),$d,(string)$d,sprintf('%04d-%02d-%02d',$d,(($id+5)%12)+1,($id*7)%28+1),$dp]); }
$ev->execute([3,$ty('residence'),1805,'1805','1805',3]); $ev->execute([5,$ty('residence'),1840,'1840','1840',2]);
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,4),(3,5,8),(4,11,12)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(2,5),(2,6),(3,10),(4,1)");
$pdo->prepare("INSERT INTO events(scope,family_id,event_type_id,year,date_text,sort_date,place_id) VALUES('family',?,?,?,?,?,?)")->execute([2,$ty('marriage'),1808,'14 juin 1808','1808-06-14',3]); $marr = (int) $pdo->lastInsertId();
$w = $pdo->prepare("INSERT INTO event_witnesses(event_id,person_id,note,position,signed) VALUES(?,?,?,?,?)");
$w->execute([$marr,1,'témoin',1,1]); $w->execute([$marr,9,'témoin',2,0]); $w->execute([$marr,11,'ami',3,null]);
$w->execute([$birth[5],3,'parrain',1,1]); // Jean (5) reçoit le prénom de son parrain Jean (3)
$pdo->exec("INSERT INTO media(id,title,media_type,filename,date_text,transcription) VALUES(1,'La noce de 1908','image','noce.png','1908',''),(2,'Photo Secret','image','secret.png','1900',''),(3,'Portrait de Jean','image','portrait.png','1840',''),
  (4,'Souvenir de Paris','image','recto.png','1902',''),(5,'Verso','image','verso.png','1902','Chère Rose, tout va bien ici. Paul'),(6,'Mémé raconte la moisson','audio','voix.mp3','1960','On partait tôt avec les faux'),(7,'La montre','image','objet.png','1900','')");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,x,y,w,h,tag_type) VALUES(1,3,0.1,0.2,0.15,0.2,'person'),(1,4,0.4,0.2,0.15,0.2,'person'),(1,10,0.7,0.2,0.15,0.2,'person'),(2,9,0.3,0.3,0.2,0.2,'person')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(3,'person',3)");
require_once 'lib/albums.php'; albums_install($pdo);
$pdo->exec("INSERT INTO photo_albums(id,title,date_text) VALUES(1,'Album DURAND','1840–1908')");
$pdo->exec("INSERT INTO photo_album_items(album_id,media_id,position,caption) VALUES(1,1,1,'La noce'),(1,3,2,'Jean'),(1,2,3,'Le secret')");
$pdo->exec("INSERT INTO proof_cases(id,person_id,related_id,question,conclusion,certainty) VALUES(1,3,1,'Jean est-il le fils de Pierre ?','Oui, trois actes concordent.','probable')");
$pdo->exec("INSERT INTO proof_items(case_id,kind,text,position) VALUES(1,'for','Acte de baptême de 1780',1),(1,'against','Âge décalé au recensement',2),(1,'research','Chercher le contrat',3)");
$pdo->exec("INSERT INTO postcards(id,media_id,verso_media_id,title,sent_date,writer_person_id,recipient_person_id,place_id) VALUES(1,4,5,'Souvenir de Paris','1902-07-14',7,8,3)");
$pdo->prepare("INSERT INTO audio_transcripts(media_id,filename,lines_json,text) VALUES(6,'voix.mp3',?,'')")->execute([json_encode([['start' => 0, 'text' => 'On partait tôt avec les faux'], ['start' => 3, 'text' => 'La soupe arrivait à midi']])]);
$pdo->exec("INSERT INTO census_records(id,year,place_id,address) VALUES(1,1836,2,'Le bourg')");
$pdo->exec("INSERT INTO census_members(census_id,person_id,display_name,age_text,occupation,household_position,is_primary) VALUES(1,3,'Jean MAZAUD','56','tisserand','chef',1),(1,4,'Anne DURAND','51','','épouse',0),(1,9,'Secret DURAND','12','','fils',0),(1,NULL,'Antoine LACOMBE','25','domestique','domestique',0)");
$pdo->exec("INSERT INTO poilu_units(person_id,unit_name,date_from,position) VALUES(7,'92e régiment d’infanterie','1913-10-10',1)");
$pdo->exec("INSERT INTO poilu_events(person_id,event_date,kind,place_text,note) VALUES(7,'1914-08-22','bataille','Lyon','Bataille'),(7,'1916-04-11','blessure','Paris','Blessé')");
$pdo->exec("INSERT INTO succession_acts(id,kind,title,date_text,year) VALUES(1,'partage','Partage de Pierre MAZAUD','1811',1811)");
$pdo->exec("INSERT INTO succession_people(act_id,person_id,txt,role,zone,position) VALUES(1,1,'','défunt','deceased',0),(1,3,'','héritier','heir',1),(1,6,'','héritière','heir',2),(1,9,'','héritier','heir',3)");
$pdo->exec("INSERT INTO succession_goods(act_id,label,value_amount,value_unit,to_json,position) VALUES(1,'La maison du bourg',3000,'F','[\"3\"]',1),(1,'Le pré du moulin',1000,'F','[\"6\"]',2)");
$pdo->exec("INSERT INTO museums(id,title,imported) VALUES(1,'Musée MAZAUD',0)");
$pdo->exec("INSERT INTO museum_rooms(id,museum_id,position,name,settings_json) VALUES(1,1,0,'Le salon','{}')");
$pdo->exec("INSERT INTO museum_items(room_id,position,kind,media_id,title,cartel,in_tour) VALUES(1,0,'photo',3,'Portrait de Jean','Vers 1840',1),(1,1,'photo',2,'Photo Secret','',1)");
$pdo->exec("INSERT INTO investigations(id,person_id,title) VALUES(1,3,'Qui était le père de Jean ?')");
require_once 'lib/enquetes_plus.php'; enqp_ensure($pdo);
$pdo->prepare("INSERT INTO investigation_extras(investigation_id,perso) VALUES(1,?)")->execute([json_encode(['bx' => ['wall' => ['cards' => [['id' => 'a', 't' => 'Jean MAZAUD, né 1780', 'x' => 20, 'y' => 20], ['id' => 'b', 't' => 'Pierre MAZAUD', 'x' => 300, 'y' => 40], ['id' => 'c', 't' => 'Acte de baptême', 'x' => 60, 'y' => 220]], 'links' => [['a' => 'a', 'b' => 'c'], ['a' => 'c', 'b' => 'b']]]]])]);
$pdo->exec("INSERT INTO cousinades(id,title,ancestor_id,date_text,place_text) VALUES(1,'Cousinade MAZAUD',1,'14 juillet 2027','Aurillac')");
$pdo->exec("INSERT INTO family_objects(title,kind,holder_person_id) VALUES('La montre du grand-père','montre',3),('Le carnet secret','carnet',9)");
$pdo->exec("INSERT INTO coats_of_arms(id,title,blazon) VALUES(1,'Armes MAZAUD','D’azur au lion d’or')");
$pdo->exec("INSERT INTO coat_of_arms_people(coat_id,person_id) VALUES(1,1)");
echo json_encode(['ok' => 1, 'marr' => $marr]);`);
    if (!/"ok"/.test(out)) throw new Error(out);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|403|404/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animScenes16 && window.LCNDA_EXT?.animRender && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
    const api = (p, a, q = {}) => p.evaluate(async ([x, y]) => { try { return await window.LCNDA_APP.api(x, y); } catch (e) { return {error: e.message}; } }, [a, q]);
    const closeAll = p => p.evaluate(() => { window.LCNDA_EXT.__anim?.close?.(); document.querySelectorAll('dialog[open]').forEach(d => d.close()); });
    /** dessine une scène hors écran à t = 0, ½, 1 : couleurs, empreinte, textes écrits (fillText) */
    const render = (p, k, extra = {}) => p.evaluate(async ([k, extra]) => {
        const X = window.LCNDA_EXT, R = X.animRender, S = X.animScenes16;
        S.refresh(); // les données relues (comme à l'ouverture du Studio)
        const sc = {id: 'T' + k + Math.random(), type: k, name: k, captions: [], pics: [], ...S.TYPES[k].make({}), ...extra};
        const proj = {format: '16:9', bg: '#111', scenes: [sc]}, W = 480, H = 270;
        const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
        const texts = [], ft = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { texts.push(String(s)); return ft.call(this, s, ...a); };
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
            return {frames, again: h2, els: R.elementsOf(sc, st).map(e => e.key), own: S.TYPES[k].elements(sc, st).map(e => ({key: e.key, opts: (e.opts || []).map(o => o.p)})), msg: st.msg || '', texts, data: st.d};
        } finally { CanvasRenderingContext2D.prototype.fillText = ft; }
    }, [k, extra]);
    const clean = async (p, label, kiosk) => {
        for (const kind of KINDS) for (const q of [{}, {pid: 9}, {pid: 10}]) {
            const r = await api(p, 'as16_data', {kind, ...q}), s = JSON.stringify(r);
            assert.ok(!r.error, `${label} ${kind} : ${r.error}`);
            assert.doesNotMatch(s, SECRET, `${label} ${kind} ${JSON.stringify(q)} : jamais la fiche confidentielle`);
            if (kind !== 'groupphoto' || kiosk) assert.doesNotMatch(s, LIVING, `${label} ${kind} ${JSON.stringify(q)} : jamais un vivant`);
            assert.doesNotMatch(s, /Personne #/, `${label} ${kind} : jamais « Personne #id »`);
        }
        for (const what of ['albums', 'cases', 'postcards', 'audios', 'groupphotos', 'photos', 'census', 'successions', 'marriages', 'museums', 'soldiers', 'places', 'walls', 'cousinades']) {
            const r = await api(p, 'as16_pick', {what}); assert.ok(Array.isArray(r.items), what + ' ' + JSON.stringify(r)); assert.doesNotMatch(JSON.stringify(r), kiosk ? /Secret|Vivant/ : SECRET, label + ' pick ' + what);
        }
    };
    try {
        const p = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage(); watch(p);
        await p.goto(base); await ready(p);

        await t('les 32 sortes sont rangées (ext.animSceneTypes), au menu « ＋ Scène », avec le modèle « 📺 film muet »', async () => {
            const r = await p.evaluate(K => { const X = window.LCNDA_EXT; return K.map(k => { const x = X.animSceneTypes[k]; return {k, ok: !!(x && x.make && x.prepare && x.over && x.elements && x.pane && x.refresh), icon: x?.icon, label: x?.label}; }); }, KEYS);
            r.forEach(x => { assert.ok(x.ok, x.k); assert.ok(x.icon && x.label, x.k); });
            for (const k of ['voyage16', 'mur16']) {
                await p.evaluate(k => window.LCNDA_EXT.openAnimStudio({template: k}), k);
                await p.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]', {timeout: 20000});
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].type), k, 'modèle ' + k);
                await closeAll(p);
            }
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({template: 'filmmuet16'}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]', {timeout: 20000});
            const fm = await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes.map(s => ({type: s.type, gray: s.fx?.gray, grain: s.fx?.grain})));
            assert.equal(fm[0].type, 'intertitre16'); assert.ok(fm.length >= 4 && fm.some(s => s.type !== 'intertitre16' && s.gray === 1 && s.grain > 0), JSON.stringify(fm));
            await closeAll(p);
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({})); await p.waitForSelector('.an-dlg [data-an="add"]', {timeout: 20000});
            await p.click('.an-dlg [data-an="add"]'); await sleep(400);
            const menu = await p.evaluate(() => document.body.innerText);
            r.forEach(x => assert.ok(menu.includes(x.label), 'au menu « ＋ Scène » : ' + x.label));
            assert.ok(menu.includes('Modèle : le film muet'), 'le modèle au menu');
            await p.keyboard.press('Escape'); await closeAll(p);
        });
        await t('serveur : as16_data — les données de la base d’après la recette, sans vivant ni fiche confidentielle', async () => {
            await clean(p, 'normal', false);
            const d = {}; for (const kind of KINDS) d[kind] = await api(p, 'as16_data', {kind});
            assert.ok(d.voyage.stops.length >= 2, 'le voyage a des étapes : ' + JSON.stringify(d.voyage));
            assert.ok(d.cortege.line.length >= 3 && !d.cortege.line.some(x => /Vivant/.test(x.name)), JSON.stringify(d.cortege));
            assert.equal(d.preuve.case.items.length, 3); assert.deepEqual(d.preuve.case.items.map(i => i.kind), ['for', 'against', 'neutral']);
            assert.deepEqual(d.album.album.photos.map(x => x.filename), ['portrait.png'], 'les photos où figurent la fiche confidentielle ou le vivant sont écartées'); assert.equal(d.album.album.hidden, 2);
            const faces = d.groupphoto.faces; assert.equal(faces.length, 3, JSON.stringify(d.groupphoto));
            const liv = faces.find(f => f.living); assert.ok(liv && liv.name === 'Vivant VALOMBRE' && !liv.dates && !liv.occ, 'le vivant : son nom seul ' + JSON.stringify(liv));
            assert.match(d.postcard.card.text, /Chère Rose/); assert.ok(d.postcard.card.from && d.postcard.card.to, 'la route de l’envoi');
            assert.equal(d.voix.lines.length, 2); assert.equal(d.voix.lines[1].t, 3);
            const rows = d.recensement.census.rows; assert.equal(rows.length, 4); assert.equal(rows.filter(r => r.name === '').length, 1, 'la fiche confidentielle sans nom');
            assert.equal(d.mariage.wedding.witnesses.length, 2); assert.equal(d.mariage.wedding.hiddenCount, 1); assert.equal(d.mariage.wedding.date, '1808-06-14');
            assert.ok(d.prenomtransmis.chains.some(c => c.first === 'Jean' && c.links.length === 2), JSON.stringify(d.prenomtransmis));
            assert.ok(d.soldat.steps.length >= 3 && d.soldat.steps.some(s => s.lat), JSON.stringify(d.soldat));
            assert.equal(d.succession.act.deceased, 'Pierre MAZAUD'); assert.equal(d.succession.act.hiddenCount, 1);
            const sh = Object.fromEntries(d.succession.act.heirs.filter(h => h.name !== '—').map(h => [h.name, h.share])); assert.equal(sh['Jean MAZAUD'], .75); assert.equal(sh['Louise MAZAUD'], .25);
            assert.equal(d.musee.museum.rooms[0].items.length, 1);
            assert.equal(d.mur.wall.cards.length, 3); assert.equal(d.mur.wall.links.length, 2);
            assert.equal(d.valise.objects.length, 1, 'l’objet tenu par la fiche confidentielle est écarté');
            assert.ok(d.trouvailles.hiddenCount >= 2 && d.trouvailles.named.length >= 8, 'vivant et confidentielle : comptés, pas nommés');
            assert.equal((await api(p, 'as16_data', {kind: 'fairepart', fp: 'cousinade'})).fields.name, 'Cousinade MAZAUD');
            assert.match((await api(p, 'as16_data', {kind: 'fairepart', fp: 'mariage'})).fields.name, /Jean MAZAUD & Anne DURAND/);
            assert.equal(d.blason.rows.length, 8); assert.equal(d.adn.rows[0].s >= 1, true);
            assert.ok(d.adn.rows.every(r => r.s !== 1 || !/Vivant/.test(r.name)), 'la personne de départ vivante n’est pas montrée');
            const cr = await api(p, 'as16_data', {kind: 'credits', pids: '3,9,10'}); assert.deepEqual(cr.people.map(x => x.name), ['Jean MAZAUD']); assert.equal(cr.hiddenCount, 2);
            assert.ok((await api(p, 'as16_data', {kind: '<script>'})).error, 'une sorte inconnue est refusée');
        });
        await t('chaque scène dessine à t = 0, ½, 1 (canevas non vide), depuis la base et l’exemple ; même image au même instant', async () => {
            for (const k of KEYS) for (const src of ['base', 'sample']) {
                const r = await render(p, k, {src});
                r.frames.forEach((f, i) => assert.ok(f.colors >= 3, `${k} ${src} t=${[0, .5, 1][i]} : ${f.colors} couleurs (${r.msg})`));
                assert.ok(new Set(r.frames.map(f => f.hash)).size >= 2, `${k} ${src} : l’image bouge (${r.msg})`);
                assert.equal(r.again, r.frames[1].hash, `${k} ${src} : même image au même instant (aperçu = export)`);
                const all = r.texts.join(' | ');
                assert.doesNotMatch(all, SECRET, `${k} ${src} : aucune fiche confidentielle écrite`);
                if (k !== 'groupe16') assert.doesNotMatch(all, LIVING, `${k} ${src} : aucun vivant écrit`);
                assert.doesNotMatch(all, /Personne #|undefined|NaN/, `${k} ${src} : ${all.slice(0, 300)}`);
            }
            assert.deepEqual(errs, []);
        });
        await t('les éléments de chaque scène sont dans els (✎), avec la forme ou l’italique (el.opts)', async () => {
            for (const k of KEYS) {
                const r = await render(p, k, {src: 'sample'});
                assert.ok(r.own.length >= 3, k + ' : ' + r.own.map(e => e.key));
                r.own.forEach(e => assert.ok(r.els.includes(e.key), `${k} : ${e.key} dans els`));
                assert.ok(r.own.some(e => e.opts.includes('shape')), k + ' : au moins un élément avec une forme');
                assert.ok(r.own.some(e => e.opts.includes('italic')), k + ' : au moins un texte avec l’italique');
            }
        });
        await t('police, couleur, taille et forme gardées après « ↻ Refaire avec les données » ; et elles changent l’image', async () => {
            for (const k of ['cortege16', 'adn16', 'village16', 'mur16', 'veillee16', 'preuve16']) {
                const r = await p.evaluate(async k => {
                    const X = window.LCNDA_EXT, R = X.animRender, S = X.animScenes16;
                    const sc = {id: 'R' + k, type: k, name: k, captions: [], pics: [], ...S.TYPES[k].make({}), src: 'base'};
                    const els = S.TYPES[k].elements(sc, {}), shp = els.find(e => (e.opts || []).some(o => o.p === 'shape')), txt = els.find(e => e.props.includes('font'));
                    const other = (shp.opts.find(o => o.p === 'shape').list.map(x => x[0]).filter(Boolean))[1];
                    const W = 480, H = 270, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
                    const snap = async () => { await R.drawFrame(g, {scenes: [sc], bg: '#000'}, sc.dur * .9, W, H); const d = g.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; };
                    const plain = await snap();
                    sc.els = {[txt.key]: {font: 'serif', color: '#ff0000', size: 1.7, italic: '1'}, [shp.key]: {shape: other, color: '#00ff00', size: 1.4}};
                    const before = JSON.stringify(sc.els), styled = await snap();
                    S.refresh([sc]); const after1 = await snap();
                    return {plain, styled, after1, same: JSON.stringify(sc.els) === before, els: sc.els};
                }, k);
                assert.ok(r.same, k + ' : els gardés ' + JSON.stringify(r.els));
                assert.notEqual(r.styled, r.plain, k + ' : le style change l’image');
                assert.equal(r.after1, r.styled, k + ' : même image après ↻ Refaire (données inchangées)');
            }
        });
        await t('Studio : 3 allures ✓/✗, « ⚙️ Réglages avancés ▸ », badge « ⛓ à jour », forme dans l’éditeur d’élément, gardées après ↻ Refaire', async () => {
            await closeAll(p);
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'cortege16'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]', {timeout: 20000});
            assert.equal((await p.$$('.an-dlg [data-an-xt] [data-a16-look]')).length, 3, 'trois allures');
            assert.match(await p.$eval('.an-dlg [data-an-xt]', e => e.textContent), /✓.*·.*✗/, 'une ligne « ✓ · ✗ »');
            assert.ok(await p.$('.an-dlg [data-an-xt] details.a16-adv'), '« ⚙️ Réglages avancés ▸ »');
            await p.waitForFunction(() => /⛓ à jour/.test(document.querySelector('.an-dlg [data-a16-badge]')?.textContent || ''), null, {timeout: 15000});
            await p.click('.an-dlg [data-a16-look="ancien"]'); await sleep(300);
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.__anim.P.data.scenes[0].look), 'ancien');
            await p.click('.an-dlg [data-an="els"]'); await p.waitForSelector('.an-dlg [data-an-el="walkers"]');
            await p.click('.an-dlg [data-an-el="walkers"]');
            await p.waitForSelector('.an-dlg [data-an-elrow="walkers"] select[data-an-ep="shape"]');
            await p.selectOption('.an-dlg [data-an-elrow="walkers"] select[data-an-ep="shape"]', 'pawn'); await sleep(300);
            await p.click('.an-dlg [data-an-el="names"]');
            await p.waitForSelector('.an-dlg [data-an-elrow="names"] select[data-an-ep="italic"]');
            await p.selectOption('.an-dlg [data-an-elrow="names"] select[data-an-ep="italic"]', '1'); await sleep(200);
            await p.evaluate(() => { const r = document.querySelector('.an-dlg [data-an-elrow="names"] [data-an-ep="size"]'); r.value = '1.6'; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(300);
            await p.click('.an-dlg [data-an="elsclose"]'); await p.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]');
            const pick = () => p.evaluate(() => { const s = window.LCNDA_EXT.__anim.P.data.scenes[0]; return {shape: s.els?.walkers?.shape, size: s.els?.names?.size, italic: s.els?.names?.italic, look: s.look, bg: s.bg}; });
            const before = await pick(); assert.equal(before.shape, 'pawn'); assert.equal(Number(before.size), 1.6); assert.equal(before.italic, '1');
            await p.click('.an-dlg [data-a16-redo]'); await sleep(900);
            assert.deepEqual(await pick(), before, 'gardés après ↻ Refaire');
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
        await t('une donnée changée dans la base : badge « ↻ à refaire », la scène garde ses données jusqu’à « ↻ Refaire », puis l’image change', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'cortege16'}}));
            await p.waitForFunction(() => /⛓ à jour/.test(document.querySelector('.an-dlg [data-a16-badge]')?.textContent || ''), null, {timeout: 20000});
            const shot = () => p.evaluate(async () => { const X = window.LCNDA_EXT, R = X.animRender, s = X.__anim.P.data.scenes[0]; const c = document.createElement('canvas'); c.width = 480; c.height = 270; const g = c.getContext('2d'); await R.drawFrame(g, {scenes: [s], bg: '#000'}, s.dur * .95, 480, 270); const d = g.getImageData(0, 0, 480, 270).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] + d[i + 1] * 3 + d[i + 2] * 7) >>> 0; return h; });
            const h0 = await shot();
            php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; db()->exec("UPDATE persons SET first_name='Barthélemy', updated_at=CURRENT_TIMESTAMP WHERE id=5");`);
            await p.click('.an-dlg [data-a16-look="clair"]'); // le panneau se repeint et compare la recette relue à ce que montre la scène
            await p.waitForFunction(() => /↻ à refaire/.test(document.querySelector('.an-dlg [data-a16-badge]')?.textContent || ''), null, {timeout: 15000});
            await p.click('.an-dlg [data-a16-look="nuit"]'); await sleep(500);
            assert.equal(await shot(), h0, 'tant qu’on ne refait pas, la scène garde ses données');
            await p.click('.an-dlg [data-a16-redo]'); await sleep(1200);
            assert.notEqual(await shot(), h0, '↻ Refaire : le nouveau prénom est dessiné');
            const r = await render(p, 'cortege16', {src: 'base'}); assert.ok(r.texts.some(x => /Barthélemy/.test(x)), 'le nouveau prénom écrit');
            await p.waitForFunction(() => /⛓ à jour/.test(document.querySelector('.an-dlg [data-a16-badge]')?.textContent || ''), null, {timeout: 15000});
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
        await t('🎞 générique et 🧭 sommaire suivent le film (personnes des recettes, chapitres)', async () => {
            const r = await p.evaluate(async () => {
                const X = window.LCNDA_EXT, S = X.animScenes16, mk = (type, extra = {}) => ({id: type + Math.random(), type, name: type, captions: [], pics: [], ...S.TYPES[type].make({}), ...extra});
                const scenes = [mk('sommaire16'), mk('intertitre16', {title: 'Les origines'}), mk('voyage16', {pid: 3}), mk('intertitre16', {title: 'La guerre'}), mk('soldat16', {pid: 7}), mk('generique16')];
                S.refresh(scenes);
                const d = await S.dataOf(scenes[5]);
                return {chap: scenes[0]._chapters.map(c => c.name), pids: scenes[5]._pids, people: d.people.map(x => x.name)};
            });
            assert.deepEqual(r.chap, ['Les origines', 'La guerre']); assert.deepEqual(r.pids.sort(), [3, 7]); assert.deepEqual(r.people.sort(), ['Jean MAZAUD', 'Paul DURAND']);
        });
        await t('390 px : le panneau (réglages avancés ouverts) ne déborde pas', async () => {
            const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}); const q = await ctx.newPage(); watch(q);
            await q.goto(base); await ready(q);
            for (const k of ['voyage16', 'postale16', 'generique16', 'livre16']) {
                await q.evaluate(k => window.LCNDA_EXT.openAnimStudio({scene: {type: k}}), k);
                await q.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]', {timeout: 20000});
                await q.evaluate(() => { const d = document.querySelector('.an-dlg .a16-adv'); if (d) d.open = true; }); await sleep(400);
                const over = await q.evaluate(() => { const W = document.documentElement.clientWidth; const bad = [...document.querySelectorAll('.an-dlg [data-an-xt] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > W + 1; }).slice(0, 5).map(e => e.className || e.tagName); return {sw: document.documentElement.scrollWidth, W, bad}; });
                assert.ok(over.sw <= over.W + 1 && !over.bad.length, k + ' : ' + JSON.stringify(over));
                await closeAll(q);
            }
            await ctx.close();
        });
        await t('mode consultation (kiosque) : ni vivant ni fiche confidentielle (pas même la photo de groupe), panneau en lecture seule', async () => {
            php(`require 'lib/bootstrap.php'; kiosk_enter(['password' => 'secret12']);`);
            await p.goto(base); await ready(p);
            await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 10000});
            await clean(p, 'kiosque', true);
            assert.equal((await api(p, 'as16_data', {kind: 'groupphoto'})).photo, null, 'la photo où figure un vivant n’est pas montrée');
            for (const k of KEYS) { const r = await render(p, k, {src: 'base'}); assert.doesNotMatch(r.texts.join(' | '), /Secret|Vivant/, 'kiosque ' + k); }
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({scene: {type: 'adn16'}}));
            await p.waitForSelector('.an-dlg [data-an-xt] [data-a16-redo]', {timeout: 20000});
            assert.ok(await p.$eval('.an-dlg [data-an-xt]', e => [...e.querySelectorAll('[data-an-f]')].every(x => x.disabled || x.readOnly) && [...e.querySelectorAll('[data-a16-look]')].every(x => x.disabled)), 'réglages en lecture seule');
            assert.equal(await p.$('.an-dlg [data-a16-person]'), null, 'pas de choix de personne');
            await p.click('.an-dlg [data-a16-redo]'); await sleep(500);
            assert.deepEqual(errs, []);
            await closeAll(p);
        });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
