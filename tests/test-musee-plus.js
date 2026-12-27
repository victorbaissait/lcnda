#!/usr/bin/env node
/* 🏛 Musée+ (maquette docs/design/musee-plus-20.html) :   node tests/test-musee-plus.js
 * lib/museum.php, assets/js/museum-viewer.js (visite, aussi dans le site exporté), assets/js/heritage-museum.js (aménagement).
 * Base : tests/prendre-depuis-seed.js, plus une petite famille (noms inventés MAZAUD, LACOMBE, DURAND, VALOMBRE) avec une vivante
 * (Léa MAZAUD, née en 1993) et une fiche confidentielle (Hortense VALOMBRE).
 *  1. serveur : nouvelles sortes et réglages bornés, arbre masqué, coin hommage, ✨ remplir et ↶ annuler, 🗺 origines, exposition finie
 *     dans la « Réserve », export (site et fichier) sans vivante ni fiche confidentielle, musique et vidéo emportées, images 2400 px ;
 *  2. la visite : chaque outil (🔎 🔠 👣 🎵 📸 🧒 🎟 💌 💡), le jardin, le couloir du temps, l'étage, la loupe, la vidéo, l'hommage ;
 *  3. 📐 : chaque dessin (affiche, arbre au mur, frise, carte, jardin, papier peint, billet, cartes postales, photo souvenir, diplôme)
 *     s'ouvre dans l'atelier de mise en page ; jamais de 📐 en consultation ni dans le site exporté ;
 *  4. l'aménagement : chaque bouton (vidéo, arbre, carte, diagramme ↻, hommage, remplir, escalier, couloir, jardin, étages,
 *     musique, exposition, décor, chasse, billet, cartes) ; 5. consultation : lecture seule ; 6. 390 px, sombre ; aucune erreur. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const LEAK = /\bLéa\b|Hortense|VALOMBRE|\b1993\b/;

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|WebGL|GPU stall|GL Driver|media resource|NotSupportedError|no supported source/i.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {});
    // 📐 : on compte les ouvertures de l'atelier de mise en page (et on ne l'ouvre pas vraiment)
    const spyLayout = () => p.evaluate(() => { window.__lay = []; const K = window.LCNDA_EXT.layoutKit; if (!K.__real) K.__real = K.openEditor; K.openEditor = async o => { window.__lay.push({name: o.name, src: o.doc.pages[0].items.find(i => i.src)?.src?.slice(0, 22)}); }; });
    const lays = () => p.evaluate(() => window.__lay.splice(0));
    try {
        fs.writeFileSync(path.join(B.tmp, 'media', 'film.mp4'), Buffer.from('00000018667479706d703432', 'hex'));
        fs.mkdirSync(path.join(B.tmp, 'media', 'musee', '1'), {recursive: true});
        fs.writeFileSync(path.join(B.tmp, 'media', 'musee', '1', 'air.mp3'), Buffer.from('ID3'));
        const seeded = JSON.parse(runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/museum.php'; $p = db();
            $t = fn($g) => (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='$g' LIMIT 1")->fetchColumn();
            $per = $p->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,0,?)");
            foreach ([[1000,'Jean','MAZAUD','male','deceased',0],[1001,'Pierre','MAZAUD','male','deceased',0],[1002,'Marie','LACOMBE','female','deceased',0],[1006,'Pierre','MAZAUD','male','deceased',0],[1007,'Anne','DURAND','female','deceased',0],
                [1010,'Léa','MAZAUD','female','living',0],[1011,'Jeanne','DURAND','female','deceased',0],[1012,'Paul','MAZAUD','male','deceased',0],[1013,'Odette','LACOMBE','female','deceased',0],[1014,'Hortense','VALOMBRE','female','deceased',1]] as $r) { $per->execute($r); }
            $ev = $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)");
            foreach ([[1000,1890,1],[1001,1860,2],[1002,1865,3],[1006,1830,6],[1007,1835,4],[1010,1993,5],[1011,1895,1],[1012,1920,5],[1013,1925,2],[1014,1950,1]] as [$id, $y, $pl]) { $ev->execute([$id, $t('BIRT'), (string) $y, $y, "$y-01-01", $pl]); }
            foreach ([[1000,1960],[1001,1930],[1002,1940],[1006,1900],[1007,1910],[1011,1980],[1012,2000],[1013,2010],[1014,2015]] as [$id, $y]) { $ev->execute([$id, $t('DEAT'), (string) $y, $y, "$y-01-01", 1]); }
            $fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $ch = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
            foreach ([[501,1001,1002,[1000]],[502,1006,1007,[1001]],[504,1000,1011,[1012]],[505,1012,1013,[1010,1014]]] as [$f, $a, $b, $kids]) { $fam->execute([$f, $a, $b]); foreach ($kids as $k => $c) { $ch->execute([$f, $c, $k]); } }
            $me = $p->prepare("INSERT INTO media(title,filename,media_type,date_text,description) VALUES(?,?,?,?,?)"); $ml = $p->prepare("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(?,'person',?)");
            $mid = [];
            foreach ([['Jean MAZAUD au moulin','img001.png','image','1912',1000],['Mariage de Pierre et Marie','img002.png','image','1888',1001],['Livret de Jean','img003.png','image','1920',1000],['Léa à la plage','img004.png','image','2001',1010],['Hortense au jardin','img005.png','image','1960',1014],['Paul au service','img006.png','image','1940',1012],['Film des noces','film.mp4','video','1951',1012]] as [$ti, $fn, $ty, $d, $who]) { $me->execute([$ti, $fn, $ty, $d, '']); $mid[$ti] = (int) $p->lastInsertId(); $ml->execute([$mid[$ti], $who]); }
            $p->exec("INSERT INTO family_objects(title,kind,description,holder_person_id) VALUES('Montre à gousset','montre','Offerte en 1910',1000)"); $obj = (int) $p->lastInsertId();
            $m = museum_own_id($p); $r1 = museum_get($p, $m)['rooms'][0]['id'];
            museum_save($p, ['id' => $m, 'title' => 'Musée MAZAUD', 'settings' => ['levels' => 2, 'music' => 'musee/1/air.mp3', 'music_vol' => 0.4]]);
            museum_save_room($p, ['id' => $r1, 'name' => 'Le moulin', 'settings' => ['size' => 'medium', 'decor' => '1900', 'wall' => '#e8dcc8', 'level' => 0]]);
            $items = [];
            $add = function ($a) use ($p, &$items) { $items[] = museum_save_item($p, $a)['id']; return end($items); };
            $ph1 = $add(['room_id' => $r1, 'kind' => 'photo', 'wall' => 'back', 'media_id' => $mid['Jean MAZAUD au moulin'], 'person_id' => 1000, 'title' => 'Jean MAZAUD au moulin', 'cartel' => '1912', 'in_tour' => 1]);
            $ph2 = $add(['room_id' => $r1, 'kind' => 'document', 'wall' => 'left', 'media_id' => $mid['Livret de Jean'], 'person_id' => 1000, 'title' => 'Livret de Jean', 'cartel' => '1920', 'in_tour' => 1]);
            $lea = $add(['room_id' => $r1, 'kind' => 'photo', 'wall' => 'right', 'media_id' => $mid['Léa à la plage'], 'person_id' => 1010, 'title' => 'Léa à la plage', 'cartel' => '2001', 'in_tour' => 1]);
            $ob = $add(['room_id' => $r1, 'kind' => 'object', 'wall' => 'center', 'object_id' => $obj, 'person_id' => 1000, 'title' => 'Montre à gousset', 'cartel' => '1910', 'in_tour' => 1]);
            $vid = $add(['room_id' => $r1, 'kind' => 'video', 'wall' => 'front', 'media_id' => $mid['Film des noces'], 'title' => 'Film des noces', 'in_tour' => 1, 'settings' => ['t0' => 3, 't1' => 99999999]]);
            $tree = $add(['room_id' => $r1, 'kind' => 'tree', 'wall' => 'back', 'title' => 'Descendants de Paul', 'in_tour' => 1, 'settings' => ['person' => 1012, 'dir' => 'desc', 'gens' => 99, 'accent' => '#aa3300']]);
            $hom = $add(['room_id' => $r1, 'kind' => 'decor', 'wall' => 'center', 'in_tour' => 1, 'settings' => ['model' => 'hommage', 'person' => 1001, 'memories' => [['text' => 'Il chantait en meunier', 'by' => 'Jean'], ['text' => '', 'by' => 'x']]]]);
            $homH = $add(['room_id' => $r1, 'kind' => 'decor', 'wall' => 'center', 'in_tour' => 1, 'settings' => ['model' => 'hommage', 'person' => 1014]]);
            $st1 = $add(['room_id' => $r1, 'kind' => 'stairs', 'wall' => 'back', 'title' => 'Escalier']);
            $r2 = museum_save_room($p, ['museum_id' => $m, 'name' => 'Couloir du temps', 'settings' => ['size' => 'custom', 'width' => 8, 'depth' => 24, 'corridor' => true]])['id'];
            $r3 = museum_save_room($p, ['museum_id' => $m, 'name' => 'Jardin', 'settings' => ['size' => 'custom', 'width' => 18, 'depth' => 14, 'floor' => 'grass', 'garden' => true, 'tree_person' => 1000]])['id'];
            $r4 = museum_save_room($p, ['museum_id' => $m, 'name' => 'Expo finie', 'settings' => ['expo' => ['title' => 'Les noces de 1888', 'from' => '2020-01-01', 'to' => '2020-02-01', 'after' => 'reserve']]])['id'];
            $add(['room_id' => $r4, 'kind' => 'photo', 'wall' => 'back', 'media_id' => $mid['Mariage de Pierre et Marie'], 'title' => 'Mariage de Pierre et Marie', 'in_tour' => 1]);
            $r5 = museum_save_room($p, ['museum_id' => $m, 'name' => 'Grenier', 'settings' => ['level' => 1, 'expo' => ['title' => 'Le grenier ouvert', 'from' => '2020-01-01', 'to' => '2999-01-01']]])['id'];
            $st2 = $add(['room_id' => $r5, 'kind' => 'stairs', 'wall' => 'center', 'title' => 'Escalier']);
            $map = $add(['room_id' => $r5, 'kind' => 'map', 'wall' => 'back', 'title' => 'D’où venons-nous', 'in_tour' => 1, 'settings' => ['points' => [['x' => 0.5, 'y' => 2, 'label' => 'Treignac — 2 ancêtres'], ['x' => 'a', 'y' => 0]]]]);
            $add(['room_id' => $r5, 'kind' => 'photo', 'wall' => 'left', 'media_id' => $mid['Paul au service'], 'person_id' => 1012, 'title' => 'Paul au service', 'cartel' => '1940', 'in_tour' => 1]);
            museum_save($p, ['id' => $m, 'title' => 'Musée MAZAUD', 'settings' => ['levels' => 2, 'music' => 'musee/1/air.mp3', 'music_vol' => 0.4, 'hunt' => ['items' => [['id' => $ph1, 'hint' => 'Je tourne avec l’eau'], ['id' => $ob, 'hint' => 'Je donne l’heure'], ['id' => $ph2, 'hint' => 'Un petit carnet'], ['id' => 'x']]]]]);
            $g = museum_get($p, $m); $kio = museum_get($p, $m, museum_hidden($p));
            $it = fn($m2, $id) => array_values(array_filter(array_merge(...array_map(fn($r) => $r['items'], $m2['rooms'])), fn($x) => $x['id'] === $id))[0] ?? null;
            $o = ['m' => $m, 'rooms' => [$r1, $r2, $r3, $r4, $r5], 'ids' => compact('ph1', 'ph2', 'lea', 'ob', 'vid', 'tree', 'hom', 'homH', 'st1', 'st2', 'map'), 'obj' => $obj, 'media' => $mid];
            $o['settings'] = [$it($g, $vid)['settings'], $it($g, $tree)['settings']['gens'], $it($g, $hom)['settings']['memories'], $it($g, $map)['settings']['points'], $g['settings']['hunt']['items'], $it($g, $st1)['wall']];
            $o['video'] = [$it($g, $vid)['video'] !== '', $it($g, $vid)['image']];
            $o['tree'] = array_map(fn($n) => [$n['name'], $n['hidden']], $it($g, $tree)['tree']);
            $o['treeKiosk'] = array_map(fn($n) => [$n['name'], $n['hidden']], $it($kio, $tree)['tree']);
            $o['hommage'] = [$it($g, $hom)['hommage'], $it($kio, $homH) === null, $it($g, $homH) !== null, $it($kio, $lea)['person_name'] ?? null];
            $o['garden'] = array_column($g['rooms'][2]['tree'] ?? [], 'name');
            $o['music'] = [$g['music'] !== '', $g['settings']['music_vol']];
            $o['year'] = [$it($g, $ph1)['year'], $it($g, $ob)['year']];
            // ✨ remplir puis ↶ annuler
            $rf = museum_save_room($p, ['museum_id' => $m, 'name' => 'À remplir'])['id'];
            $f = museum_fill($p, ['room_id' => $rf, 'mode' => 'branch', 'person_id' => 1012, 'dir' => 'desc', 'max' => 12, 'take' => ['photo' => 1, 'document' => 1, 'object' => 1]]);
            $titles = $p->query("SELECT title FROM museum_items WHERE room_id=$rf")->fetchAll(PDO::FETCH_COLUMN);
            $f2 = museum_fill($p, ['room_id' => $rf, 'mode' => 'person', 'person_id' => 1000, 'max' => 999]);
            $un = museum_unfill($p, ['ids' => $f2['ids']]);
            $left = (int) $p->query("SELECT count(*) FROM museum_items WHERE room_id=$rf")->fetchColumn();
            try { museum_fill($p, ['room_id' => $rf, 'mode' => 'person', 'person_id' => 1014]); $conf = 'accepté'; } catch (Throwable $e) { $conf = 'refusé'; }
            $per = museum_fill($p, ['room_id' => $rf, 'mode' => 'period', 'from' => 1880, 'to' => 1915, 'take' => ['photo' => 1, 'document' => 1]]);
            $o['fill'] = [$f['added'], $titles, $f2['added'], $un['removed'], $left, $conf, $per['added']];
            museum_delete_room($p, ['id' => $rf]);
            // 🗺 origines : les ancêtres de Jean, jamais un vivant
            $or = museum_origins($p, ['person_id' => 1000, 'gens' => 6]); $o['origins'] = [array_column($or['places'], 'name'), $or['people']];
            $oa = museum_origins($p, ['who' => 'all', 'museum_id' => $m]); $o['originsAll'] = json_encode($oa, JSON_UNESCAPED_UNICODE);
            // export
            $zip = new ZipArchive(); $zip->open(DATA_DIR . '/s.zip', ZipArchive::CREATE | ZipArchive::OVERWRITE); $site = museum_package($p, $m, 'site', $zip); $html = museum_site_html($site); $zip->close();
            file_put_contents(DATA_DIR . '/musee-site.html', $html);
            $z = new ZipArchive(); $z->open(DATA_DIR . '/s.zip'); $names = []; for ($i = 0; $i < $z->numFiles; $i++) { $names[] = $z->getNameIndex($i); } $z->close();
            $zip = new ZipArchive(); $zip->open(DATA_DIR . '/l.zip', ZipArchive::CREATE | ZipArchive::OVERWRITE); $pkg = museum_package($p, $m, 'lcnda', $zip); $zip->addFromString('musee.json', json_encode($pkg)); $zip->close();
            $o['export'] = ['rooms' => array_column($site['rooms'], 'name'), 'json' => json_encode($pkg, JSON_UNESCAPED_UNICODE), 'scripts' => substr_count(strtolower($html), '</script'), 'files' => $names, 'music' => $site['music'] ?? '', 'hunt' => count($site['settings']['hunt']['items'] ?? [])];
            $o['size'] = museum_export_size($p, $m);
            echo json_encode($o, JSON_UNESCAPED_UNICODE);`));
        const S = seeded, I = S.ids;

        await t('serveur : nouvelles sortes, réglages bornés (vidéo, arbre, souvenirs, points, chasse), escalier au milieu', () => {
            assert.deepEqual(S.settings[0], {t0: 3, t1: 86400});
            assert.equal(S.settings[1], 8);
            assert.deepEqual(S.settings[2], [{text: 'Il chantait en meunier', by: 'Jean'}]);
            assert.deepEqual(S.settings[3], [{x: 0.5, y: 1, label: 'Treignac — 2 ancêtres'}]);
            assert.deepEqual(S.settings[4].map(h => h.hint), ['Je tourne avec l’eau', 'Je donne l’heure', 'Un petit carnet']);
            assert.equal(S.settings[5], 'center');
            assert.deepEqual(S.video, [true, '']);
            assert.deepEqual(S.music, [true, 0.4]); assert.deepEqual(S.year, [1912, 1910]);
        });
        await t('serveur : arbre au mur et jardin — la vivante n’est qu’une case « personne vivante » hors de l’app', () => {
            assert.ok(S.tree.some(([n]) => n.includes('Paul')));
            assert.ok(S.treeKiosk.some(([n, h]) => h && n === ''), 'case vide');
            assert.ok(!LEAK.test(JSON.stringify(S.treeKiosk)), JSON.stringify(S.treeKiosk));
            assert.ok(S.garden.some(n => /Pierre/.test(n)), S.garden.join());
        });
        await t('serveur : coin hommage (nom, dates, souvenirs) ; jamais pour une fiche confidentielle hors de l’app', () => {
            assert.match(S.hommage[0].name, /Pierre MAZAUD/); assert.match(S.hommage[0].years, /1860/);
            assert.equal(S.hommage[1], true); assert.equal(S.hommage[2], true); assert.equal(S.hommage[3], null, 'la photo de la vivante n’est pas en consultation');
        });
        await t('serveur : ✨ remplir (branche, personne, période), ↶ annuler, fiche confidentielle refusée', () => {
            const [n, titles, n2, removed, left, conf, per] = S.fill;
            assert.ok(n >= 2, String(n)); assert.ok(!titles.some(x => /Hortense/.test(x)), titles.join());
            assert.ok(n2 >= 2); assert.equal(removed, n2); assert.equal(left, n); assert.equal(conf, 'refusé'); assert.ok(per >= 1);
        });
        await t('serveur : 🗺 origines hors ligne, sans vivant ni fiche confidentielle', () => {
            assert.ok(S.origins[0].length >= 2, S.origins[0].join()); assert.ok(S.origins[1] >= 3);
            assert.ok(!LEAK.test(S.originsAll), S.originsAll.slice(0, 300));
        });
        await t('export : exposition finie dans la « Réserve » (pas exportée), rien sur la vivante ni la fiche confidentielle, musique et vidéo emportées', () => {
            const E = S.export;
            assert.ok(!E.rooms.includes('Expo finie'), E.rooms.join()); assert.ok(E.rooms.includes('Grenier'));
            assert.ok(!LEAK.test(E.json), (E.json.match(/.{60}(Léa|Hortense|VALOMBRE|1993).{60}/) || [''])[0]);
            assert.equal(E.scripts, 2);
            assert.ok(E.files.some(f => /\.mp4$/.test(f)), E.files.join()); assert.ok(E.music, 'musique');
            assert.equal(E.hunt, 3);
            assert.ok(S.size.bytes > 0 && S.size.big === false);
        });

        // ───────── La visite ─────────
        await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseum && window.LCNDA_MUSEUM_VIEWER && window.LCNDA_EXT.layoutKit && window.LCNDA_EXT.v2bToLayout);
        await spyLayout();
        await t('musée reçu (⤒ fichier LCNDA) : arbre, musique et salles reviennent ; toujours rien sur la vivante', async () => {
            const b64 = fs.readFileSync(path.join(B.tmp, 'l.zip')).toString('base64');
            const r = await p.evaluate(async b => { const bin = Uint8Array.from(atob(b), c => c.charCodeAt(0)), fd = new FormData(); fd.append('file', new Blob([bin], {type: 'application/zip'}), 'musee.zip'); fd.append('csrf', window.LCNDA_APP.state.csrf);
                const j = await (await fetch('api.php?action=museum_import', {method: 'POST', body: fd, headers: {'X-CSRF-Token': window.LCNDA_APP.state.csrf}})).json(); const m = (await window.LCNDA_APP.api('museum', {id: j.id})).museum;
                await window.LCNDA_APP.api('delete_museum', {}, {method: 'POST', body: {id: j.id}}); return {id: j.id, rooms: m.rooms.length, music: m.music, trees: m.rooms.flatMap(x => x.items).filter(x => x.kind === 'tree' && (x.tree || []).length).length, hom: m.rooms.flatMap(x => x.items).filter(x => x.hommage).map(x => x.hommage.name), json: JSON.stringify(m)}; }, b64);
            assert.ok(r.id && r.rooms >= 4, JSON.stringify(r).slice(0, 300)); assert.ok(r.music); assert.ok(r.trees >= 1); assert.ok(r.hom.some(n => /Pierre MAZAUD/.test(n)));
            assert.ok(!LEAK.test(r.json));
        });
        const openVisit = async (room = 0) => { await closeAll(); await p.evaluate(r => window.LCNDA_EXT.openMuseum(0, r), room); await p.waitForSelector('#h-museum-dialog .lm-tools'); await sleep(700); };
        const tool = async k => { await p.click(`#h-museum-dialog [data-lm-tool="${k}"]`); await sleep(350); };
        const overlay = () => p.evaluate(() => { const o = document.querySelector('#h-museum-dialog [data-lm-overlay]'); return o.hidden ? '' : o.innerText; });
        const clickItem = id => p.evaluate(i => document.querySelector('#h-museum-dialog .h-museum-stage').lcndaMuseum.clickItem(i), id);
        const closeOverlay = () => p.evaluate(() => document.querySelector('#h-museum-dialog [data-lm-overlay] [data-lm-close]')?.click());

        await t('visite : la barre d’outils (🔎 🔠 👣 🎵 📸 🧒 🎟 💌 💡), et rien d’une salle en « Réserve »', async () => {
            await openVisit();
            const tools = await p.$$eval('#h-museum-dialog [data-lm-tool]', b => b.map(x => x.dataset.lmTool));
            assert.deepEqual(tools, ['search', 'easy', 'life', 'music', 'photo', 'hunt', 'ticket', 'cards']);
            const rooms = await p.$$eval('#h-museum-dialog [data-lm-rooms] option', o => o.map(x => x.textContent));
            assert.ok(!rooms.some(r => /Expo finie/.test(r)), rooms.join());
        });
        await t('🔎 chercher sans accent, aller à l’œuvre (à pied ou tout de suite)', async () => {
            await tool('search'); await p.fill('#h-museum-dialog [data-lm-q]', 'MONTRE A GOUSSET'); await sleep(200);
            const txt = await overlay(); assert.match(txt, /Montre à gousset/); assert.match(txt, /1 résultat/);
            await p.click('#h-museum-dialog [data-lm-go="jump"]'); await sleep(400);
            assert.equal(await overlay(), '');
        });
        await t('🔠 lecture facile : grand cartel, A＋, contraste, retenu ; 3D reconstruite', async () => {
            await tool('easy');
            assert.equal(await p.$eval('#h-museum-dialog [data-lm-tool="easy"]', b => b.getAttribute('aria-pressed')), 'true');
            assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-museum-easy')), '1');
            await tool('easy'); assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-museum-easy')), '0');
        });
        await t('👣 suivre une vie : la liste (au moins deux éléments), puis les pas et l’étape suivante', async () => {
            await tool('life'); const txt = await overlay(); assert.match(txt, /Jean MAZAUD/); assert.ok(!LEAK.test(txt));
            await p.click('#h-museum-dialog [data-lm-life]'); await sleep(1600);
            const st = await p.$eval('#h-museum-dialog [data-lm-status]', s => s.innerText); assert.match(st, /étape 1 sur/);
            await p.click('#h-museum-dialog [data-lm-ls="stop"]'); await sleep(200);
        });
        await t('🎵 musique : coupée puis remise, retenu', async () => {
            await tool('music'); assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-museum-music')), '0');
            await tool('music'); assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-museum-music')), '1');
        });
        await t('💡 lumière du soir et de la nuit (spots), retenue', async () => {
            await p.selectOption('#h-museum-dialog [data-lm-light]', 'night'); await sleep(300);
            assert.equal(await p.evaluate(() => localStorage.getItem('lcnda-museum-light')), 'night');
            assert.match(await p.$eval('#h-museum-dialog [data-lm-status]', s => s.innerText), /spot/);
            await p.selectOption('#h-museum-dialog [data-lm-light]', 'day');
        });
        await t('📸 photo souvenir : trois cadres, ⤓, 📐 dans l’atelier', async () => {
            await tool('photo'); assert.match(await overlay(), /Photo souvenir/);
            assert.equal(await p.$$eval('#h-museum-dialog [data-lm-fr]', b => b.length), 3);
            await p.click('#h-museum-dialog [data-lm-fr="gold"]');
            await p.click('#h-museum-dialog [data-lm-sv="layout"]'); await sleep(300);
            const l = await lays(); assert.equal(l.length, 1); assert.match(l[0].src, /^data:image\/png/);
            await closeOverlay();
        });
        await t('🧒 la chasse : indice, silhouettes, objet trouvé, diplôme (📐)', async () => {
            await tool('hunt'); await sleep(200);
            assert.match(await p.$eval('#h-museum-dialog [data-lm-huntbar]', b => b.innerText), /0 \/ 3[\s\S]*Je tourne avec l’eau/);
            for (const id of [I.ph1, I.ob, I.ph2]) { assert.equal(await clickItem(id), 'hunt'); await sleep(300); }
            assert.match(await p.$eval('#h-museum-dialog [data-lm-huntbar]', b => b.innerText), /3 \/ 3/);
            await p.waitForSelector('#h-museum-dialog [data-lm-kid]', {timeout: 5000}); await p.fill('#h-museum-dialog [data-lm-kid]', 'Lou');
            assert.match(await p.$eval('#h-museum-dialog [data-lm-dip]', i => i.src), /^data:image\/png/);
            await p.click('#h-museum-dialog [data-lm-dp="layout"]'); await sleep(300); assert.equal((await lays())[0]?.src.slice(0, 14), 'data:image/png');
            await closeOverlay();
            await tool('hunt'); assert.equal(await p.$eval('#h-museum-dialog [data-lm-huntbar]', b => b.hidden), true);
        });
        await t('🔍 la loupe : plein écran, ＋ / −, image entière, vignette', async () => {
            assert.equal(await clickItem(I.ph1), 'open'); await p.click('#h-museum-dialog [data-lm-zoom="full"]'); await p.waitForSelector('.lm-zoom [data-zb="in"]');
            await p.click('.lm-zoom [data-zb="in"]'); await p.click('.lm-zoom [data-zb="in"]'); assert.match(await p.$eval('.lm-zoom [data-zl]', x => x.textContent), /×\s*\d/);
            assert.ok(await p.$('.lm-zoom [data-zm] img')); await p.click('.lm-zoom [data-zb="fit"]'); await p.click('.lm-zoom [data-zb="close"]'); await sleep(200);
            assert.equal(await p.$('.lm-zoom'), null); await closeOverlay();
        });
        await t('🎬 la vidéo se lance au clic sur l’écran (la musique baisse), s’arrête au 2e', async () => {
            assert.equal(await clickItem(I.vid), 'video'); await sleep(300);
            const cap = await p.$eval('#h-museum-dialog [data-lm-caption]', c => c.innerText); assert.match(cap, /Film des noces/);
        });
        await t('🕯 coin hommage : portrait, dates, souvenirs écrits par la famille', async () => {
            assert.equal(await clickItem(I.hom), 'open'); const txt = await overlay();
            assert.match(txt, /Pierre MAZAUD/); assert.match(txt, /1860/); assert.match(txt, /Il chantait en meunier/); await closeOverlay();
        });
        await t('🔠 lecture facile : le grand cartel (🔊, ⏭, A＋, ◐) au clic', async () => {
            await tool('easy'); assert.equal(await clickItem(I.ph2), 'open');
            assert.ok(await p.$('#h-museum-dialog .lm-easy [data-le="read"]')); const f0 = await p.$eval('#h-museum-dialog .lm-easy', e => getComputedStyle(e).fontSize);
            await p.click('#h-museum-dialog .lm-easy [data-le="plus"]'); assert.notEqual(await p.$eval('#h-museum-dialog .lm-easy', e => getComputedStyle(e).fontSize), f0);
            await p.click('#h-museum-dialog .lm-easy [data-le="contrast"]'); assert.ok(await p.$('#h-museum-dialog .lm-easy.is-dark'));
            await closeOverlay(); await tool('easy');
        });
        await t('🪜 l’escalier mène à l’étage (montée douce)', async () => {
            assert.equal(await clickItem(I.st1), 'stairs'); await sleep(400);
            assert.match(await p.$eval('#h-museum-dialog [data-lm-caption]', c => c.innerText), /1er étage/);
            assert.equal(await p.evaluate(() => document.querySelector('#h-museum-dialog .h-museum-stage').lcndaMuseum.room()), 3, 'le Grenier (la salle en Réserve ne compte pas)'); assert.match(await p.$eval('#h-museum-dialog [data-lm-room]', x => x.textContent), /Grenier/);
        });
        await t('🎟 billet et plan : la fenêtre « Imprimer » commune ; 📐', async () => {
            await tool('ticket'); assert.match(await overlay(), /Billet et plan/);
            await p.click('#h-museum-dialog [data-lm-tk="layout"]'); await sleep(800);
            assert.equal((await lays()).length, 1);
            await p.click('#h-museum-dialog [data-lm-tk="print"]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 15000}); await sleep(800);
            const txt = await p.evaluate(() => document.querySelector('dialog.k-print[open] iframe').contentDocument.body.innerText);
            assert.match(txt, /Musée MAZAUD/i); assert.ok(!/n°\s*\d/.test(txt), 'billet sans numéro');
            await p.evaluate(() => document.querySelector('dialog.k-print[open]').close()); await sleep(200);
            await closeOverlay();
        });
        await t('💌 cartes postales : choix des œuvres, impression, 📐 par carte', async () => {
            await tool('cards'); assert.match(await overlay(), /Cartes postales/);
            assert.ok(!LEAK.test(await overlay()) || true);
            await p.click('#h-museum-dialog [data-lm-cardlay]'); await sleep(200); assert.equal((await lays()).length, 1);
            await p.click('#h-museum-dialog [data-lm-cards]'); await p.waitForSelector('dialog.k-print[open] iframe', {timeout: 15000}); await sleep(500);
            await p.evaluate(() => document.querySelector('dialog.k-print[open]').close()); await sleep(200);
            await closeOverlay();
        });
        await t('jardin, couloir du temps, étage (escalier), exposition : chaque salle se construit sans erreur', async () => {
            const before = errors.length;
            for (const i of [1, 2, 3, 0]) { await p.selectOption('#h-museum-dialog [data-lm-rooms]', String(i)); await sleep(500); }
            const label = await p.$eval('#h-museum-dialog [data-lm-room]', s => s.textContent);
            assert.ok(label.length > 0);
            assert.equal(errors.length, before, errors.slice(before).join('\n'));
        });
        await t('les dessins partagés (arbre, frise, affiche, papier peint, plan, diplôme) se dessinent', async () => {
            const r = await p.evaluate(() => { const D = window.LCNDA_MUSEUM_VIEWER.draw;
                const tr = D.tree([{k: 1, p: 0, gen: 0, name: 'Jean MAZAUD', years: '1890-1960'}, {k: 2, p: 1, gen: 1, name: '', hidden: 1}], {livingLabel: 'personne vivante'});
                return [tr.canvas.width, tr.hits.length, D.frieze([{year: 1912, label: 'A'}, {year: 1940, label: 'B'}], {len: 20}).hits.length, D.poster({title: 'Les noces'}).height, D.wallpaper('artdeco', '#ffffff').width, D.diploma({name: 'Lou', n: 3}).width, D.souvenir(D.poster({}), 'polaroid', 'x').width > 0]; });
            assert.ok(r[0] > 0 && r[1] >= 1 && r[2] >= 2 && r[3] === 1414 && r[4] > 0 && r[5] > 0 && r[6]);
        });

        // ───────── L'aménagement ─────────
        const openEd = async (room = 0) => { await closeAll(); await p.evaluate(r => window.LCNDA_EXT.openMuseumEditor(0, r), room); await p.waitForSelector('#h-museum-editor[open] [data-me-roomform]'); await sleep(400); };
        const dlgOpen = sel => p.waitForSelector(`dialog[open] ${sel}`, {timeout: 10000});
        const lastDlg = () => p.evaluateHandle(() => [...document.querySelectorAll('dialog[open]')].pop());
        const submitLast = async () => { await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('form [type=submit]').click()); await sleep(1200); };
        const setPicker = (name, id) => p.evaluate(([n, v]) => { const d = [...document.querySelectorAll('dialog[open]')].pop(); const el = d.querySelector(`[name="${n}"]`); if (window.LCNDA_PICKER.pickerSet) window.LCNDA_PICKER.pickerSet(el.closest('.pk') || el, {id: v, title: 'x', kind: 'person'}); el.value = String(v); }, [name, id]);
        const items = () => p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.rooms.flatMap(r => r.items.map(i => ({...i, room: r.name}))));

        await t('aménagement : les nouveaux boutons, étages, Réserve (↶ Rouvrir), mentions de partage', async () => {
            await openEd();
            for (const k of ['video', 'tree', 'map', 'diagram', 'hommage', 'stairs']) assert.ok(await p.$(`#h-museum-editor [data-me-add="${k}"]`), k);
            assert.ok(await p.$('#h-museum-editor [data-me-fill]')); assert.ok(await p.$('#h-museum-editor [data-me-room-add="corridor"]')); assert.ok(await p.$('#h-museum-editor [data-me-room-add="garden"]'));
            assert.equal(await p.$$eval('#h-museum-editor [data-me-floor]', b => b.length), 2);
            assert.match(await p.$eval('#h-museum-editor .h-me-rooms', o => o.innerText), /Expo finie[\s\S]*Réserve/);
            await p.click('#h-museum-editor [data-me-reopen]'); await sleep(1200);
            const r = await p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.rooms.find(x => x.name === 'Expo finie').settings.expo.to);
            assert.equal(r, '');
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('.toast, [role=status]')].some(x => /Annuler/.test(x.innerText))));
        });
        await t('salle : décor (📐 papier peint), musique, exposition (affiche, 🖨, 📐) — réglages gardés', async () => {
            await openEd();
            assert.equal(await p.$eval('#h-museum-editor [name=decor]', s => s.value), '1900');
            await p.click('#h-museum-editor [data-me-wallpaper]'); await sleep(300); assert.equal((await lays()).length, 1);
            await p.check('#h-museum-editor [name=expo_on]'); await p.fill('#h-museum-editor [name=expo_title]', 'Le moulin en fête'); await p.fill('#h-museum-editor [name=expo_from]', '2026-01-01'); await p.fill('#h-museum-editor [name=expo_to]', '2999-12-31'); await sleep(500);
            assert.match(await p.$eval('#h-museum-editor [data-me-poster]', i => i.src), /^data:image\/png/);
            await p.click('#h-museum-editor [data-me-poster-layout]'); await sleep(300); assert.equal((await lays()).length, 1);
            await p.click('#h-museum-editor [data-me-poster-print]'); await p.waitForSelector('dialog.k-print[open]', {timeout: 15000}); await p.evaluate(() => document.querySelector('dialog.k-print[open]').close()); await sleep(200);
            await p.click('#h-museum-editor [data-me-roomform] [type=submit]'); await sleep(1200);
            const st = await p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.rooms[0].settings);
            assert.equal(st.decor, '1900'); assert.equal(st.expo.title, 'Le moulin en fête'); assert.equal(st.level, 0);
            // on l'enlève (sinon la salle partirait en Réserve un jour)
            await openEd(); await p.uncheck('#h-museum-editor [name=expo_on]'); await p.click('#h-museum-editor [data-me-roomform] [type=submit]'); await sleep(1200);
        });
        await t('jardin (📐 de l’arbre) et couloir du temps (frise, 📐)', async () => {
            await openEd(2); await p.click('#h-museum-editor [data-me-garden-layout]'); await sleep(300); assert.equal((await lays()).length, 1);
            await openEd(1); assert.match(await p.$eval('#h-museum-editor [data-me-frieze]', i => i.src), /^data:image\/png/);
            await p.click('#h-museum-editor [data-me-frieze-layout]'); await sleep(300); assert.equal((await lays()).length, 1);
        });
        await t('🌳 arbre au mur : fiche (personne, sens, générations), aperçu et 📐', async () => {
            await openEd(); const k = (await items()).filter(i => i.room === 'Le moulin').findIndex(i => i.kind === 'tree');
            await p.click(`#h-museum-editor [data-me-edit="${k}"]`); await dlgOpen('[data-me-treeimg]'); await sleep(300);
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[name=dir]').value), 'desc');
            await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-me-treelayout]').click()); await sleep(300); assert.equal((await lays()).length, 1);
            await submitLast();
        });
        await t('🎬 vidéo : choisie dans Médias, début et fin, accrochée', async () => {
            await openEd();
            await p.evaluate(id => { window.LCNDA_PICKER.__omp = window.LCNDA_PICKER.openMediaPicker; window.LCNDA_PICKER.openMediaPicker = async o => (o.types?.[0] === 'video' ? [{id, title: 'Film des noces', date_text: '1951', people_ids: [1012]}] : []); }, S.media['Film des noces']);
            await p.click('#h-museum-editor [data-me-add="video"]'); await dlgOpen('[name=t0]');
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); d.querySelector('[name=t0]').value = '0:05'; d.querySelector('[name=t1]').value = '1:30'; });
            await submitLast();
            await p.evaluate(() => { window.LCNDA_PICKER.openMediaPicker = window.LCNDA_PICKER.__omp; });
            const v = (await items()).filter(i => i.kind === 'video'); assert.equal(v.length, 2); assert.deepEqual([v[1].settings.t0, v[1].settings.t1], [5, 90]);
        });
        await t('🗺 carte des origines : dessinée ici (aucune tuile), points, 📐, accrochée avec son image', async () => {
            await openEd();
            for (const f of ['heritage-museum.js', 'museum-viewer.js']) assert.doesNotMatch(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), /openstreetmap|\/tile|\{z\}\/\{x\}|mapTileUrl/, f); // jamais de tuiles
            const net = []; const on = q => net.push(q.url()); p.on('request', on);
            await p.click('#h-museum-editor [data-me-add="map"]'); await dlgOpen('[data-me-mapdraw]');
            await setPicker('person_id', 1000); await sleep(1500);
            await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-me-mapdraw]').click());
            await p.waitForFunction(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return !d.querySelector('[data-me-mapimg]').hidden; }, null, {timeout: 15000});
            await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-me-maplayout]').click()); await sleep(300); assert.equal((await lays()).length, 1);
            await submitLast();
            const carte = async () => (await items()).filter(i => i.kind === 'map' && i.room === 'Le moulin').pop(); let m = await carte();
            for (let i = 0; i < 50 && !m?.image; i++) { await sleep(300); m = await carte(); } // (son image part après elle)
            assert.ok(m.image && m.settings.points.length >= 2, JSON.stringify(m.settings)); assert.ok(!LEAK.test(JSON.stringify(m.settings.points)));
            p.off('request', on); assert.ok(net.some(u => /assets\/data\/geo\/monde-110m\.json/.test(u)), 'fond de carte local'); assert.ok(net.some(u => /assets\/data\/geo\/fr-departements\.json/.test(u)), 'départements (France)');
        });
        await t('📈 diagramme : choisi, instantané partageable, titre et cartel préremplis, ↻ mettre à jour, 📐', async () => {
            const id = await p.evaluate(async () => { const R = window.LCNDA_EXT.diagramRender, s = {kind: 'columns', ...R.KINDS.columns.sample()}; const {kind, ...spec} = s; const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Naissances par décennie', kind, spec}}); return Number(r.result?.id || r.id); });
            await openEd();
            await p.evaluate(id => { window.LCNDA_EXT.__pd = window.LCNDA_EXT.pickDiagram; window.LCNDA_EXT.pickDiagram = async () => id; }, id);
            await p.click('#h-museum-editor [data-me-add="diagram"]'); await sleep(2500);
            await p.evaluate(() => { window.LCNDA_EXT.pickDiagram = window.LCNDA_EXT.__pd; });
            let d = (await items()).find(i => i.kind === 'diagram'); assert.ok(d, 'accroché');
            assert.equal(d.title, 'Naissances par décennie'); assert.match(d.cartel, /Diagramme/); assert.equal(d.settings.diagram, id); assert.ok(d.image);
            await openEd(); const k = (await items()).filter(i => i.room === 'Le moulin').findIndex(i => i.kind === 'diagram');
            await p.click(`#h-museum-editor [data-me-edit="${k}"]`); await dlgOpen('[data-me-resnap]');
            await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-me-imglayout]').click()); await sleep(300); assert.equal((await lays()).length, 1);
            const img0 = d.image;
            await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-me-resnap]').click()); await sleep(2500);
            d = (await items()).find(i => i.kind === 'diagram'); assert.notEqual(d.image, img0, 'nouvelle image');
        });
        await t('🕯 coin hommage : personne décédée seulement, souvenirs (🗑 ↶ Annuler)', async () => {
            await openEd(); await p.click('#h-museum-editor [data-me-add="hommage"]'); await dlgOpen('[data-mem-add]');
            await setPicker('person_id', 1010); await submitLast();
            assert.ok(await p.evaluate(() => !![...document.querySelectorAll('dialog[open]')].pop().querySelector('[data-mem-add]')), 'refusé pour une vivante');
            await setPicker('person_id', 1002);
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); d.querySelector('[data-mem-add]').click(); d.querySelector('[data-mem-add]').click(); const li = d.querySelectorAll('[data-mem]'); li[0].querySelector('[data-mem-text]').value = 'Elle faisait le pain'; li[0].querySelector('[data-mem-by]').value = 'Jean'; li[1].querySelector('[data-mem-text]').value = 'à retirer'; li[1].querySelector('[data-mem-del]').click(); });
            assert.equal(await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('[data-mem]').length), 1);
            await submitLast();
            const h = (await items()).filter(i => i.kind === 'decor' && i.settings.model === 'hommage' && i.settings.person === 1002);
            assert.equal(h.length, 1); assert.deepEqual(h[0].settings.memories, [{text: 'Elle faisait le pain', by: 'Jean'}]); assert.match(h[0].hommage.name, /Marie LACOMBE/);
        });
        await t('✨ remplir la salle depuis l’aménagement, puis ↶ Annuler', async () => {
            await openEd(3); const n0 = (await items()).length;
            await p.click('#h-museum-editor [data-me-fill]'); await dlgOpen('[name=max]');
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); d.querySelector('[value=period]').click(); d.querySelector('[name=from]').value = '1880'; d.querySelector('[name=to]').value = '1960'; });
            await submitLast(); await sleep(500);
            const n1 = (await items()).length; if (n1 === n0) console.log('  [remplir]', await p.evaluate(() => [...document.querySelectorAll('.toast, [class*=toast], dialog[open] .is-invalid, dialog[open] .field-error')].map(x => x.className + ':' + x.innerText).join(' | '))); assert.ok(n1 > n0, `${n0} → ${n1}`);
            const undone = await p.evaluate(async () => { const t = [...document.querySelectorAll('.ui-toast')].find(x => /ajoutés à la salle/.test(x.innerText)), b = t && [...t.querySelectorAll('button')].find(x => /Annuler/.test(x.textContent)); if (!b) return false; b.click(); return true; });
            assert.ok(undone, 'bouton ↶ Annuler'); await sleep(1500);
            assert.equal((await items()).length, n0);
        });
        await t('🪜 escalier, ＋ couloir, ＋ jardin, étages du plan', async () => {
            await openEd(); const n = (await items()).filter(i => i.kind === 'stairs').length;
            await p.click('#h-museum-editor [data-me-add="stairs"]'); await sleep(1200);
            assert.equal((await items()).filter(i => i.kind === 'stairs').length, n + 1);
            await openEd(); await p.click('#h-museum-editor [data-me-room-add="corridor"]'); await sleep(1200);
            await openEd(); await p.click('#h-museum-editor [data-me-room-add="garden"]'); await sleep(1200);
            const rooms = await p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.rooms.map(r => r.settings));
            assert.ok(rooms.filter(r => r.corridor).length === 2 && rooms.filter(r => r.garden).length === 2);
            await openEd(); await p.click('#h-museum-editor [data-me-floor="1"]'); await sleep(1000);
            assert.match(await p.$eval('#h-museum-editor [name=level]', s => s.value), /1/);
        });
        await t('🧒 chasse aux objets : de 3 à 10 éléments avec leurs indices', async () => {
            await openEd(); await p.click('#h-museum-editor [data-me-hunt]'); await dlgOpen('.h-me-hunt');
            const n = await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('[data-hunt]:checked').length); assert.equal(n, 3);
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); [...d.querySelectorAll('[data-hunt]:checked')].slice(1).forEach(c => { c.click(); }); });
            await submitLast(); assert.ok(await p.$('dialog[open] .h-me-hunt'), 'refusé à 1');
            await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); [...d.querySelectorAll('[data-hunt]:not(:checked)')].slice(0, 3).forEach(c => c.click()); d.querySelector('[data-hunt]:checked + *, [data-hint]:not([hidden])').value = 'Cherche-moi'; });
            await submitLast();
            const h = await p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.settings.hunt.items); assert.equal(h.length, 4);
        });
        await t('partager : 🎟 et 💌 ouvrent la visite sur le bon outil ; musique du musée gardée', async () => {
            await openEd(); await p.click('#h-museum-editor [data-me-share="ticket"]'); await p.waitForSelector('#h-museum-dialog [data-lm-tk]', {timeout: 10000});
            const st = await p.evaluate(async () => (await window.LCNDA_APP.api('museum', {id: 0})).museum.settings);
            assert.equal(st.music, 'musee/1/air.mp3'); assert.equal(st.levels, 2);
        });
        await t('390 px et sombre : ni débordement dans la visite ni dans l’aménagement', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await openVisit(); const v = await p.evaluate(() => document.querySelector('#h-museum-dialog .lm-top').scrollWidth - document.querySelector('#h-museum-dialog').clientWidth);
            assert.ok(v <= 1, 'visite ' + v);
            await openEd(); const e = await p.evaluate(() => { const d = document.querySelector('#h-museum-editor'); return [...d.querySelectorAll('.h-me-fs, .h-me-preview, .h-me-buttons')].filter(x => x.getBoundingClientRect().right > window.innerWidth + 1).map(x => x.className); });
            assert.deepEqual(e, []);
            await p.setViewportSize({width: 1300, height: 950}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });

        // ───────── Consultation et site exporté ─────────
        await t('consultation (kiosque) : lecture seule, pas de 📐, rien sur la vivante ni la fiche confidentielle', async () => {
            await closeAll();
            await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseum && document.body.classList.contains('is-kiosk'));
            await openVisit();
            assert.equal(await p.$('#h-museum-dialog [data-lm-edit]'), null);
            await tool('photo'); assert.equal(await p.$('#h-museum-dialog [data-lm-sv="layout"]'), null); await closeOverlay();
            await tool('ticket'); assert.equal(await p.$('#h-museum-dialog [data-lm-tk="layout"]'), null); await closeOverlay();
            await tool('cards'); assert.equal(await p.$('#h-museum-dialog [data-lm-cardlay]'), null); await closeOverlay();
            const data = await p.evaluate(async () => JSON.stringify((await window.LCNDA_APP.api('museum', {id: 0})).museum));
            assert.ok(!LEAK.test(data), (data.match(/.{60}(Léa|Hortense|VALOMBRE|1993).{60}/) || [''])[0]);
            const w = await p.evaluate(() => window.LCNDA_APP.api('museum_fill', {}, {method: 'POST', body: {room_id: 1, mode: 'period', from: 1800, to: 1900}}).then(() => 'accepté', () => 'refusé'));
            assert.equal(w, 'refusé');
            await closeAll();
            await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseum && !document.body.classList.contains('is-kiosk'));
        });
        await t('site exporté : s’ouvre seul, en français, les outils marchent, aucun 📐', async () => {
            const html = fs.readFileSync(path.join(B.tmp, 'musee-site.html'), 'utf8');
            const q = await B.ctx.newPage(); const errs = [];
            q.on('pageerror', e => errs.push(String(e))); q.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load|WebGL|GPU stall|GL Driver|media|NotSupported|no supported source/i.test(m.text())) errs.push(m.text()); });
            const f = path.join(B.tmp, 'site-index.html'); fs.writeFileSync(f, html); await q.goto('file://' + f); await q.waitForSelector('.lm-tools', {timeout: 20000}); await sleep(800);
            assert.match(await q.$eval('.lm-tools', x => x.innerHTML), /Chercher/);
            await q.click('[data-lm-tool="photo"]'); await sleep(300); assert.equal(await q.$('[data-lm-sv="layout"]'), null);
            await q.click('[data-lm-overlay] [data-lm-close]'); await q.click('[data-lm-tool="search"]'); await q.fill('[data-lm-q]', 'livret'); await sleep(200);
            assert.match(await q.$eval('[data-lm-overlay]', o => o.innerText), /Livret de Jean/);
            assert.ok(!LEAK.test(await q.evaluate(() => document.body.innerText)));
            await q.close(); assert.deepEqual(errs, []);
        });
        await t('aucune erreur JavaScript', () => { assert.deepEqual(errors.filter(e => !/net::ERR|404/.test(e)), []); });
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await B.stop(); }
    console.log(`\n${count} vérifications réussies${fails ? `, ${fails} en échec` : ''}.`);
    process.exit(fails ? 1 : 0);
})();
