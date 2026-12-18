#!/usr/bin/env node
/* 🏛 Un musée sur plusieurs étages, bâti dans un Plan de maison (maquette docs/design/musee-maison.html) :   node tests/test-musee-maison.js
 * lib/museum.php (museum_from_house, museum_house_sync, museum_house_undo, museum_houses, museum_house_preview), assets/js/museum-viewer.js
 * (étages de la cave au 5e, escalier), assets/js/heritage-museum.js (réglages, fenêtre « 🏠 Bâtir le musée dans une maison », liens ↗),
 * assets/js/heritage-house.js (« 🏛️ En faire un musée… »).
 * Base : tests/prendre-depuis-seed.js ; une maison inventée (Maison MAZAUD) : rez-de-chaussée (Cuisine en L, une pièce au nom piégé
 * « <img src=x onerror=alert(1)> », Salle, Cellier, un vide, un lit, un escalier), 1er étage (Chambre, Placard minuscule), cave (échelle).
 *  1. serveur : ancien musée inchangé (réglages, tailles), plus d'étages et cave (bornés), GET sans écriture (pas même la table des
 *     maisons), bâtir (tailles, noms, portes → passages, escaliers, forme en L, 2 m au moins, rien de privé, pas de meubles), copie vs lié,
 *     ⟳ reprendre (objets gardés, pièce supprimée → Réserve, nom changé dans le musée gardé), ↶ annuler, « dans ce musée », injections ;
 *  2. navigateur : réglages (7 niveaux, cave), onglets d'étage, fenêtre (aperçu, étages, avertissement échappé, lignes ✓ · ✗), bâtir et
 *     ↶ Annuler, ⟳ et Réserve, liens ↗ dans les deux sens, depuis le Plan de maison, visite (cave → rez-de-chaussée par l'escalier),
 *     consultation (refus serveur et pas de bouton), POST sans jeton refusé, 390 px clair et sombre, aucune erreur, rien hors de 127.0.0.1. */
'use strict';
const assert = require('assert');
const path = require('path');
const {spawnSync} = require('child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0, count = 0, cur = 'démarrage';
const t = async (name, fn) => { cur = name; try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const root = path.join(__dirname, '..');
const EVIL = '<img src=x onerror=alert(1)>';

(async () => {
    const B = await start({viewport: {width: 1300, height: 950}});
    const p = B.page, errors = B.errs, outside = [];
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|WebGL|GPU stall|GL Driver|media resource|NotSupportedError|no supported source/i.test(m.text())) errors.push(m.text()); });
    p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
    await B.ctx.route(/^https:\/\/[a-z.]*tile\.openstreetmap\.org\//, r => r.abort()); // la carte du tableau de bord (déjà là avant) : pas de réseau pendant le test
    B.ctx.on('request', r => { const u = r.url(); if (!u.startsWith(B.base) && !/^(data|blob|about):/.test(u) && !/tile\.openstreetmap\.org\//.test(u)) outside.push(cur.slice(0, 30) + ' → ' + u); });
    await p.exposeFunction('__xss', () => errors.push('XSS : onerror exécuté'));
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const php = findPhp([devBundledPhp()]) || 'php';
    const runPhp = code => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', code], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())).catch(() => {});
    const post = (action, body) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => r.result ?? r).catch(e => ({error: e.message})), [action, body]);
    const api = (action, q) => p.evaluate(([a, b]) => window.LCNDA_APP.api(a, b), [action, q || {}]);
    const noOverflow = sel => p.evaluate(s => { const out = []; const d = document.documentElement; if (d.scrollWidth > d.clientWidth + 1) out.push('page ' + d.scrollWidth); document.querySelectorAll(s).forEach(root => { if (root.scrollWidth > root.clientWidth + 1) out.push(s + ' ' + root.scrollWidth + '>' + root.clientWidth); root.querySelectorAll('*').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed') out.push((e.className || e.tagName) + ' → ' + Math.round(r.right)); }); }); return out.slice(0, 5); }, sel);
    try {
        /* ───────── 1. serveur ───────── */
        const S = JSON.parse(runPhp(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $p = db(); $o = [];
            // GET sans écriture : pas encore de maison → liste vide, et la table des maisons n'est pas créée
            $had = (int) $p->query("SELECT count(*) FROM sqlite_master WHERE name='houses'")->fetchColumn();
            $c0 = (int) $p->query('SELECT total_changes()')->fetchColumn();
            $o['noHouses'] = museum_houses($p)['houses'];
            try { museum_house_preview($p, ['house_id' => 1]); $o['previewMissing'] = 'accepté'; } catch (Throwable $e) { $o['previewMissing'] = $e->getMessage(); }
            $o['getNoTable'] = [$had, (int) $p->query("SELECT count(*) FROM sqlite_master WHERE name='houses'")->fetchColumn(), (int) $p->query('SELECT total_changes()')->fetchColumn() - $c0];
            // un ancien musée (3 niveaux) : ses réglages repassent tels quels
            $m0 = museum_own_id($p); $r0 = museum_get($p, $m0)['rooms'][0]['id'];
            museum_save($p, ['id' => $m0, 'title' => 'Musée DURAND', 'settings' => ['levels' => 3, 'plan' => true, 'closed' => ['1-2']]]);
            museum_save_room($p, ['id' => $r0, 'name' => 'Salle 1', 'settings' => ['size' => 'custom', 'width' => 14.5, 'depth' => 8, 'mx' => 0, 'mz' => 2.5, 'level' => 2, 'wall' => '#ffffff', 'floor' => 'wood']]);
            $before = $p->query("SELECT settings_json FROM museum_rooms WHERE id=$r0")->fetchColumn() . '|' . $p->query("SELECT settings_json FROM museums WHERE id=$m0")->fetchColumn();
            $g = museum_get($p, $m0); museum_save($p, ['id' => $m0, 'title' => $g['title'], 'settings' => $g['settings']]); museum_save_room($p, ['id' => $r0, 'name' => 'Salle 1', 'settings' => $g['rooms'][0]['settings']]);
            $after = $p->query("SELECT settings_json FROM museum_rooms WHERE id=$r0")->fetchColumn() . '|' . $p->query("SELECT settings_json FROM museums WHERE id=$m0")->fetchColumn();
            $o['old'] = [$before === $after, $before];
            // plus d'étages : de la cave au 5e étage, bornés
            $set = fn($v) => json_decode(museum_clean_settings($v, MUSEUM_SET_MUSEUM), true); $rset = fn($v) => json_decode(museum_clean_settings($v, MUSEUM_SET_ROOM), true);
            $o['levels'] = [$set(['levels' => 6, 'cave' => true]), $set(['levels' => 9]), $set(['levels' => 0]), $rset(['level' => -1])['level'], $rset(['level' => 5])['level'], $rset(['level' => 9])['level'], $rset(['level' => -4])['level'],
                $rset(['size' => 'custom', 'width' => 1, 'depth' => 99])];
            $o['injection'] = [$set(['house' => ['id' => "1 OR 1=1"]]), $set(['house' => ['id' => '3', 'floors' => ["f0'; DROP TABLE museums;--", 'f1'], 'name' => '<b>x</b>', 'mode' => 'link']]), $rset(['hroom' => '../../x', 'hfloor' => 'f0', 'hid' => 'abc'])];
            // la maison
            $W = fn($id, $a, $b, $mat = 'platre') => ['id' => $id, 'a' => $a, 'b' => $b, 't' => 20, 'mat' => $mat];
            $rdc = ['id' => 'f0', 'name' => 'Rez-de-chaussée', 'level' => 0, 'height' => 270, 'wallT' => 20, 'dims' => [], 'labels' => [], 'walls' => [$W('w1', [0, 360], [610, 360], 'pierre'), $W('w2', [400, 360], [400, 720]), $W('w3', [610, 0], [610, 720])],
                'openings' => [['id' => 'o1', 'wall' => 'w1', 'type' => 'door', 'pos' => 0.15, 'w' => 90], ['id' => 'o2', 'wall' => 'w3', 'type' => 'door', 'pos' => 0.75, 'w' => 90], ['id' => 'o3', 'wall' => 'w1', 'type' => 'window', 'pos' => 0.8, 'w' => 100]],
                'rooms' => [['id' => 'rk', 'name' => 'Cuisine', 'pts' => [[0, 0], [610, 0], [610, 200], [400, 200], [400, 360], [0, 360]], 'floor' => 'tomettes', 'people' => [['id' => 1000, 'label' => 'Secret VALOMBRE', 'role' => 'né ici']], 'memories' => [['text' => 'souvenir caché']]],
                    ['id' => 'ra', 'name' => '${EVIL}', 'pts' => [[0, 370], [390, 370], [390, 720], [0, 720]], 'floor' => 'parquet'],
                    ['id' => 'rs', 'name' => 'Salle', 'pts' => [[620, 0], [1000, 0], [1000, 720], [620, 720]]],
                    ['id' => 'rc', 'name' => 'Cellier', 'pts' => [[410, 370], [600, 370], [600, 720], [410, 720]]],
                    ['id' => 'rv', 'name' => 'Vide', 'pts' => [[0, 0], [100, 0], [100, 100]], 'void' => true]],
                'items' => [['id' => 'i1', 'kind' => 'escalier', 'x' => 800, 'y' => 300, 'w' => 90, 'd' => 300], ['id' => 'i2', 'kind' => 'lit', 'x' => 100, 'y' => 100, 'w' => 140, 'd' => 190]]];
            $up = ['id' => 'f1', 'name' => '1er étage', 'level' => 1, 'wallT' => 20, 'dims' => [], 'labels' => [], 'walls' => [], 'openings' => [], 'rooms' => [['id' => 'rb', 'name' => 'Chambre', 'pts' => [[620, 0], [1000, 0], [1000, 720], [620, 720]]], ['id' => 'rp', 'name' => 'Placard', 'pts' => [[0, 0], [120, 0], [120, 100], [0, 100]]]], 'items' => []];
            $cave = ['id' => 'fc', 'name' => 'Cave', 'level' => -1, 'wallT' => 20, 'dims' => [], 'labels' => [], 'walls' => [], 'openings' => [], 'rooms' => [['id' => 'rcv', 'name' => 'Cave voûtée', 'pts' => [[620, 0], [1000, 0], [1000, 500], [620, 500]]]], 'items' => [['kind' => 'echelle', 'x' => 700, 'y' => 100, 'w' => 50, 'd' => 10]]];
            $h = save_house($p, ['name' => 'Maison MAZAUD', 'place_text' => 'Saint-Flour', 'period' => 'vers 1880', 'house' => ['unit' => 'cm', 'floors' => [$rdc, $up, $cave], 'meta' => ['people' => [['id' => 1000, 'label' => 'Secret VALOMBRE']], 'note' => 'note privée LACOMBE']]])['id'];
            $o['house'] = $h;
            // GET : aperçu et liste, sans rien écrire
            $c0 = (int) $p->query('SELECT total_changes()')->fetchColumn();
            $pr = museum_house_preview($p, ['house_id' => $h]); $hs = museum_houses($p);
            $o['getNoWrite'] = (int) $p->query('SELECT total_changes()')->fetchColumn() - $c0;
            $o['preview'] = ['floors' => array_map(fn($f) => [$f['name'], $f['mlevel'], $f['rooms']], $pr['floors']), 'rooms' => array_map(fn($r) => [$r['name'], $r['level'], $r['w'], $r['d'], $r['odd'], $r['stairs']], $pr['rooms']), 'warn' => $pr['warnings'], 'doors' => $pr['doors'], 'houses' => array_column($hs['houses'], 'name')];
            // bâtir : un nouveau musée, lié à la maison
            $b = museum_from_house($p, ['house_id' => $h, 'mode' => 'link', 'where' => 'new', 'names' => 1, 'doors' => 1, 'stairs' => 1, 'colors' => 1]);
            $m = museum_get($p, $b['id']);
            $byName = []; foreach ($m['rooms'] as $r) { $byName[$r['name']] = $r; }
            $o['built'] = ['title' => $m['title'], 'settings' => $m['settings'], 'first' => $m['rooms'][0]['name'], 'room_id' => $b['room_id'] === $byName['Cuisine']['id'] || $b['room_id'] > 0,
                'rooms' => array_map(fn($r) => [$r['name'], $r['settings']['level'], $r['settings']['width'], $r['settings']['depth'], $r['settings']['mx'], $r['settings']['mz'], array_column($r['items'], 'kind')], $m['rooms']),
                'colors' => [$byName['Cuisine']['settings']['floor'], $byName['Cuisine']['settings']['wall'], $byName['${EVIL}']['settings']['floor'] ?? null],
                'ids' => array_map(fn($r) => $r['id'], $byName), 'json' => json_encode($m, JSON_UNESCAPED_UNICODE), 'warn' => array_column($b['warnings'], 'kind')];
            $o['built']['closedNames'] = array_map(function ($k) use ($m) { $n = []; foreach (explode('-', $k) as $id) { foreach ($m['rooms'] as $r) { if ((string) $r['id'] === $id) { $n[] = $r['name']; } } } sort($n); return implode(' | ', $n); }, $m['settings']['closed']);
            sort($o['built']['closedNames']);
            // une copie : ne suit pas la maison
            $cp = museum_from_house($p, ['house_id' => $h, 'mode' => 'copy', 'where' => 'new', 'floors' => ['f0']]);
            try { museum_house_sync($p, ['museum_id' => $cp['id']]); $o['copySync'] = 'accepté'; } catch (Throwable $e) { $o['copySync'] = $e->getMessage(); }
            $o['copyRooms'] = count(museum_get($p, $cp['id'])['rooms']);
            // ⟳ reprendre : un objet dans le Cellier, la Salle renommée dans le musée, puis la maison change (Cellier supprimé, Bureau ajouté, Cuisine renommée)
            $cel = $byName['Cellier']['id'];
            $obj = museum_save_item($p, ['room_id' => $cel, 'kind' => 'text', 'title' => 'Le bocal de confiture', 'description' => 'souvenir'])['id'];
            $kept = museum_save_item($p, ['room_id' => $byName['Salle']['id'], 'kind' => 'text', 'title' => 'Le portrait du grand-père'])['id'];
            museum_save_room($p, ['id' => $byName['Salle']['id'], 'name' => 'Grande salle des MAZAUD', 'intro' => '', 'settings' => $byName['Salle']['settings']]);
            $hd = house_get($p, $h)['house'];
            $hd['floors'][0]['rooms'] = array_values(array_filter($hd['floors'][0]['rooms'], fn($x) => $x['id'] !== 'rc'));
            $hd['floors'][0]['rooms'][] = ['id' => 'rn', 'name' => 'Bureau', 'pts' => [[410, 370], [600, 370], [600, 720], [410, 720]]];
            foreach ($hd['floors'][0]['rooms'] as &$rr) { if ($rr['id'] === 'rk') { $rr['name'] = 'Cuisine d’été'; } } unset($rr);
            save_house($p, ['id' => $h, 'name' => 'Maison MAZAUD', 'place_text' => 'Saint-Flour', 'period' => 'vers 1880', 'house' => $hd]);
            $sy = museum_house_sync($p, ['museum_id' => $b['id']]);
            $m2 = museum_get($p, $b['id']); $where = fn($id) => array_values(array_filter(array_map(fn($r) => in_array($id, array_column($r['items'], 'id'), true) ? $r['name'] : null, $m2['rooms'])))[0] ?? null;
            $res = array_values(array_filter($m2['rooms'], fn($r) => !empty($r['settings']['reserve'])))[0] ?? null;
            $o['sync'] = ['res' => [$sy['added'], $sy['removed'], $sy['moved']], 'names' => array_column($m2['rooms'], 'name'), 'obj' => $where($obj), 'kept' => $where($kept), 'reserve' => $res ? [$res['name'], $res['settings']['expo']['after'] ?? '', $res['settings']['expo']['to'] < date('Y-m-d')] : null];
            // ↶ annuler le ⟳ : le Cellier revient avec son objet ; puis annuler la copie (le musée disparaît)
            museum_house_undo($p, ['undo' => $sy['undo']]);
            $m3 = museum_get($p, $b['id']); $o['undoSync'] = ['names' => array_column($m3['rooms'], 'name'), 'obj' => array_values(array_filter(array_map(fn($r) => in_array($obj, array_column($r['items'], 'id'), true) ? $r['name'] : null, $m3['rooms'])))[0] ?? null];
            try { museum_house_undo($p, ['undo' => $sy['undo']]); $o['undoTwice'] = 'accepté'; } catch (Throwable $e) { $o['undoTwice'] = $e->getMessage(); }
            museum_house_undo($p, ['undo' => $cp['undo']]); $o['undoCopy'] = (int) $p->query('SELECT count(*) FROM museums WHERE id=' . (int) $cp['id'])->fetchColumn();
            try { museum_house_undo($p, ['undo' => '1 OR 1=1']); $o['undoBad'] = 'accepté'; } catch (Throwable $e) { $o['undoBad'] = $e->getMessage(); }
            // dans ce musée : les salles se posent à côté ; deux fois la même maison : refusé
            $hr = museum_from_house($p, ['house_id' => $h, 'mode' => 'copy', 'where' => 'here', 'museum_id' => $m0, 'floors' => ['f0']]);
            $g0 = museum_get($p, $m0); $o['here'] = ['n' => count($g0['rooms']), 'first' => $g0['rooms'][0]['name'], 'mx' => $g0['rooms'][0]['settings']['mx'], 'newMin' => min(array_map(fn($r) => $r['settings']['mx'], array_slice($g0['rooms'], 1))), 'levels' => $g0['settings']['levels'], 'closed1' => in_array('1-2', $g0['settings']['closed'], true)];
            try { museum_from_house($p, ['house_id' => $h, 'where' => 'here', 'museum_id' => $m0]); $o['twice'] = 'accepté'; } catch (Throwable $e) { $o['twice'] = $e->getMessage(); }
            museum_house_undo($p, ['undo' => $hr['undo']]); $o['hereUndo'] = [count(museum_get($p, $m0)['rooms']), $p->query("SELECT settings_json FROM museum_rooms WHERE id=$r0")->fetchColumn() . '|' . $p->query("SELECT settings_json FROM museums WHERE id=$m0")->fetchColumn() === $before];
            // ⤓ le partage du musée n'emporte rien de la maison
            $zip = new ZipArchive(); $zip->open(DATA_DIR . '/mh.zip', ZipArchive::CREATE | ZipArchive::OVERWRITE); $pkg = museum_package($p, $b['id'], 'lcnda', $zip); $zip->close();
            $o['export'] = json_encode($pkg, JSON_UNESCAPED_UNICODE);
            $o['museum'] = $b['id'];
            echo json_encode($o, JSON_UNESCAPED_UNICODE);`));

        await t('serveur : GET sans écriture (pas de maison : liste vide, table non créée ; aperçu et liste : 0 changement)', () => {
            assert.deepEqual(S.noHouses, []); assert.equal(S.previewMissing, 'Maison introuvable.');
            assert.equal(S.getNoTable[0], S.getNoTable[1], 'la table des maisons n’est pas créée par une lecture'); assert.equal(S.getNoTable[2], 0);
            assert.equal(S.getNoWrite, 0);
        });
        await t('serveur : un ancien musée (3 niveaux, salle sur mesure, portes fermées) repasse à l’identique', () => {
            assert.ok(S.old[0], S.old[1]); assert.match(S.old[1], /"width":14\.5,"depth":8/); assert.match(S.old[1], /"level":2/); assert.match(S.old[1], /"levels":3/);
        });
        await t('serveur : plus d’étages (jusqu’à 6 au-dessus du sol + la cave), bornés ; une salle de 2 m au moins, 40 m au plus', () => {
            assert.deepEqual(S.levels[0], {levels: 6, cave: true}); assert.deepEqual(S.levels[1], {levels: 6}); assert.deepEqual(S.levels[2], {levels: 1});
            assert.deepEqual(S.levels.slice(3, 7), [-1, 5, 5, -1]); assert.deepEqual(S.levels[7], {size: 'custom', width: 2, depth: 40});
        });
        await t('serveur : injections dans les réglages (lien de maison, clés de pièce) nettoyées', () => {
            assert.deepEqual(S.injection[0], []); const h = S.injection[1].house; assert.equal(h.id, 3); assert.deepEqual(h.floors, ['f1']); assert.equal(h.name, '<b>x</b>'); assert.equal(h.mode, 'link');
            assert.deepEqual(S.injection[2], {hfloor: 'f0'});
        });
        await t('serveur : aperçu (étages → niveaux, salles, forme en L, pièce minuscule, portes) ; les vides ne comptent pas', () => {
            assert.deepEqual(S.preview.floors, [['Cave', -1, 1], ['Rez-de-chaussée', 0, 4], ['1er étage', 1, 2]]);
            const r = Object.fromEntries(S.preview.rooms.map(x => [x[0], x.slice(1)]));
            assert.deepEqual(r.Cuisine, [0, 6.1, 3.7, true, false]); assert.deepEqual(r.Placard, [1, 2, 2, false, false]); assert.deepEqual(r.Salle.slice(0, 1), [0]); assert.equal(r.Salle[4], true, '🪜 dans la Salle');
            assert.equal(r.Chambre[4], true, '🪜 arrive dans la Chambre'); assert.equal(r['Cave voûtée'][4], true);
            assert.ok(S.preview.warn.some(w => w.kind === 'shape' && w.name === 'Cuisine' && w.w === 6.1 && w.d === 3.7));
            assert.ok(S.preview.warn.some(w => w.kind === 'tiny' && w.name === 'Placard')); assert.equal(S.preview.doors, 2); assert.deepEqual(S.preview.houses, ['Maison MAZAUD']);
        });
        await t('serveur : bâtir (nouveau musée lié) : tailles, noms, place, niveaux, cave, couleurs, passages, escaliers, pas de meuble ni rien de privé', () => {
            const B2 = S.built; assert.equal(B2.title, 'Musée de la maison MAZAUD'); assert.equal(B2.first, 'Cuisine', 'le rez-de-chaussée d’abord');
            const r = Object.fromEntries(B2.rooms.map(x => [x[0], x.slice(1)]));
            assert.deepEqual(r.Cuisine.slice(0, 5), [0, 6.1, 3.7, 0, 0]); assert.deepEqual(r.Salle.slice(0, 5), [0, 3.9, 7.2, 6.1, 0]); assert.deepEqual(r.Cellier.slice(0, 5), [0, 2.1, 3.5, 4, 3.7]);
            assert.deepEqual(r[EVIL].slice(0, 5), [0, 4, 3.5, 0, 3.7]); assert.equal(r['Cave voûtée'][0], -1); assert.equal(r.Chambre[0], 1); assert.equal(r.Placard[1], 2);
            assert.deepEqual(r.Salle[5], ['stairs']); assert.deepEqual(r.Chambre[5], ['stairs']); assert.deepEqual(r['Cave voûtée'][5], ['stairs']); assert.deepEqual(r.Cuisine[5], [], 'le lit n’est pas repris');
            assert.equal(B2.settings.levels, 2); assert.equal(B2.settings.cave, true); assert.equal(B2.settings.plan, true); assert.equal(B2.settings.house.mode, 'link'); assert.equal(B2.settings.house.name, 'Maison MAZAUD');
            assert.deepEqual(B2.colors, ['stone', '#b9ac97', 'wood']);
            assert.deepEqual(B2.closedNames, [`${EVIL} | Cellier`, 'Cellier | Cuisine', 'Cuisine | Salle'], 'seules les portes de la maison restent ouvertes (Cuisine ↔ pièce 2, Salle ↔ Cellier)');
            assert.doesNotMatch(B2.json, /Secret|VALOMBRE|note privée|LACOMBE|souvenir caché|né ici/); assert.deepEqual(B2.warn.sort(), ['shape', 'tiny']);
        });
        await t('serveur : une copie ne suit pas la maison (⟳ refusé) ; un seul étage choisi', () => {
            assert.equal(S.copySync, 'Ce musée est une copie de la maison : il ne suit pas ses changements.'); assert.equal(S.copyRooms, 4);
        });
        await t('serveur : ⟳ reprendre : salle nouvelle, objets gardés, nom changé dans le musée gardé, pièce supprimée → Réserve', () => {
            assert.deepEqual(S.sync.res, [1, 1, 1]);
            assert.ok(S.sync.names.includes('Bureau')); assert.ok(S.sync.names.includes('Cuisine d’été')); assert.ok(!S.sync.names.includes('Cellier')); assert.ok(S.sync.names.includes('Grande salle des MAZAUD'));
            assert.equal(S.sync.kept, 'Grande salle des MAZAUD'); assert.equal(S.sync.obj, 'Réserve'); assert.deepEqual(S.sync.reserve, ['Réserve', 'reserve', true]);
        });
        await t('serveur : ↶ annuler (⟳ puis copie) ; une seule fois ; jeton piégé refusé', () => {
            assert.ok(S.undoSync.names.includes('Cellier')); assert.ok(!S.undoSync.names.includes('Bureau')); assert.ok(!S.undoSync.names.includes('Réserve')); assert.equal(S.undoSync.obj, 'Cellier');
            assert.equal(S.undoTwice, 'Plus rien à annuler.'); assert.equal(S.undoCopy, 0); assert.equal(S.undoBad, 'Plus rien à annuler.');
        });
        await t('serveur : « dans ce musée » : les salles se posent à côté, l’entrée reste ; deux fois : refusé ; ↶ : comme avant', () => {
            assert.equal(S.here.n, 5); assert.equal(S.here.first, 'Salle 1'); assert.equal(S.here.mx, 0); assert.ok(S.here.newMin >= 16.5, String(S.here.newMin)); assert.equal(S.here.levels, 3); assert.ok(S.here.closed1);
            assert.match(S.twice, /déjà bâti dans cette maison/); assert.deepEqual(S.hereUndo, [1, true]);
        });
        await t('serveur : le partage du musée (fichier LCNDA) n’emporte pas le lien vers la maison', () => {
            assert.doesNotMatch(S.export, /"house"|hroom|hfloor|"hid"|Maison MAZAUD/);
        });

        /* ───────── 2. navigateur ───────── */
        await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseumEditor && window.LCNDA_EXT?.openMuseumFromHouse && window.LCNDA_EXT?.openHouse && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        const openEd = async (id = 0, room = 0) => { await closeAll(); await p.evaluate(([i, r]) => window.LCNDA_EXT.openMuseumEditor(i, r), [id, room]); await p.waitForSelector('#h-museum-editor[open]'); await sleep(400); };
        const toastUndo = async () => { await p.waitForFunction(() => [...document.querySelectorAll('#toast-region button')].some(b => /Annuler/.test(b.textContent)), null, {timeout: 8000}); await p.evaluate(() => [...document.querySelectorAll('#toast-region button')].filter(b => /Annuler/.test(b.textContent)).pop().click()); await sleep(1200); };

        await t('visite : libellés des étages (cave → 5e) et anciens niveaux inchangés ; taille d’une salle', async () => {
            const r = await p.evaluate(() => { const V = window.LCNDA_MUSEUM_VIEWER; return [[undefined, 0, 1, 2, -1, 3, 5, 9, -7].map(l => V.levelOf({settings: {level: l}})), [-1, 0, 1, 2, 3, 5].map(V.levelName), V.roomSize({size: 'custom', width: 14, depth: 10}), V.roomSize({size: 'medium'}), V.roomSize({size: 'custom', width: 2.1, depth: 1})]; });
            assert.deepEqual(r[0], [0, 0, 1, 2, -1, 3, 5, 5, -1]); assert.deepEqual(r[1], ['Cave', 'Rez-de-chaussée', '1er étage', '2e étage', '3e étage', '5e étage']);
            assert.deepEqual(r[2], [14, 10]); assert.deepEqual(r[3], [14, 10]); assert.deepEqual(r[4], [2.1, 2]);
        });
        await t('réglages du musée : 🪜 jusqu’au 5e étage et « Avec une cave » (✓ · ✗), puis un onglet par étage', async () => {
            await openEd();
            const opts = await p.$$eval('#h-museum-editor select[name=levels] option', o => o.map(x => x.textContent));
            assert.equal(opts.length, 6); assert.equal(opts[0], 'Rez-de-chaussée seul'); assert.match(opts[5], /5e étage/);
            assert.match(await p.$eval('#h-museum-editor .h-mh-levels', e => e.textContent), /✓ autant d’étages qu’une vraie maison · ✗ la visite est plus longue à parcourir/);
            await p.selectOption('#h-museum-editor select[name=levels]', '4'); await p.check('#h-museum-editor input[name=cave]');
            assert.match(await p.$eval('#h-museum-editor [data-mh-total]', e => e.textContent), /5 niveaux/);
            await p.evaluate(() => document.querySelector('#h-museum-editor [data-me-museum] [type=submit]').click()); await sleep(1500);
            await p.waitForSelector('#h-museum-editor[open] [data-me-floor]');
            const tabs = await p.$$eval('#h-museum-editor [data-me-floor]', b => b.map(x => x.textContent.trim()));
            assert.deepEqual(tabs, ['Cave', 'Rez-de-chaussée', '1er étage', '2e étage', '3e étage']);
            const lv = await p.$$eval('#h-museum-editor select[name=level] option', o => o.map(x => x.value)); assert.deepEqual(lv, ['-1', '0', '1', '2', '3']);
            await p.click('#h-museum-editor [data-me-floor="-1"]'); await sleep(1500); // une salle à la cave
            const m = await api('museum', {id: 0}); assert.ok(m.museum.rooms.some(r => Number(r.settings.level) === -1)); assert.equal(m.museum.settings.cave, true); assert.equal(m.museum.settings.levels, 4);
        });
        await t('fenêtre « 🏠 Bâtir le musée dans une maison » : maison, aperçu, étages, avertissement (nom piégé échappé), lignes ✓ · ✗', async () => {
            await openEd(); await p.click('#h-museum-editor [data-mh-build]');
            await p.waitForSelector('#h-mh-dialog[open] [data-mh-floor]');
            const d = await p.evaluate(() => { const g = document.getElementById('h-mh-dialog'); return {house: g.querySelector('[data-mh-house-pick] option:checked').textContent, svgs: g.querySelectorAll('.h-mh-arrow svg').length, floors: [...g.querySelectorAll('[data-mh-floor]')].map(b => b.textContent.trim()),
                warn: g.querySelector('.h-mh-warn')?.textContent || '', imgs: g.querySelectorAll('img').length, pros: [...g.querySelectorAll('.h-mh-opt .h-mh-pro')].map(x => x.textContent), radios: g.querySelectorAll('.h-mh-opt input[type=radio]').length, text: g.textContent,
                checks: [...g.querySelectorAll('[data-mh-opt]')].map(c => [c.dataset.mhOpt, c.checked]), newTitle: g.querySelector('[data-mh-newtitle]').textContent}; });
            assert.match(d.house, /Maison MAZAUD — Saint-Flour, vers 1880/); assert.equal(d.svgs, 2);
            assert.deepEqual(d.floors, ['✓ Cave → Cave', '✓ Rez-de-chaussée → Rez-de-chaussée', '✓ 1er étage → 1er étage']);
            assert.match(d.warn, /Les salles du musée sont rectangulaires/); assert.match(d.warn, /« Cuisine d’été » n’a pas une forme rectangulaire : elle devient un rectangle de 6,1 × 3,7 m/); assert.match(d.warn, /Placard/);
            assert.equal(d.imgs, 0, 'aucune balise <img> fabriquée par un nom de pièce'); assert.ok(d.text.includes(EVIL.slice(0, 18)), 'le nom piégé est montré comme du texte');
            assert.equal(d.radios, 4); assert.equal(d.pros.length, 4); d.pros.forEach(x => assert.match(x, /^✓ .+ · ✗ .+$/));
            assert.deepEqual(d.checks, [['names', true], ['doors', true], ['stairs', true], ['colors', false]]); assert.equal(d.newTitle, '« Musée de la maison MAZAUD »');
            await p.click('#h-mh-dialog [data-mh-floor="fc"]'); await sleep(900); // sans la cave
            assert.deepEqual(await p.$$eval('#h-mh-dialog [data-mh-floor]', b => b.map(x => x.getAttribute('aria-pressed'))), ['false', 'true', 'true']);
            await p.click('#h-mh-dialog [data-mh-floor="fc"]'); await sleep(900);
        });
        await t('bâtir (lié, nouveau musée) : le musée s’ouvre au rez-de-chaussée, lien « Bâti dans 🏠 » ; ↶ Annuler le retire', async () => {
            const before = (await p.evaluate(() => window.LCNDA_APP.api('museum_houses'))).museums.length;
            await p.check('#h-mh-dialog input[name=mode][value=link]'); await p.click('#h-mh-dialog [data-mh-go]');
            await p.waitForSelector('#h-museum-editor[open] [data-mh-house]', {timeout: 15000}); await sleep(500);
            const e = await p.evaluate(() => { const g = document.getElementById('h-museum-editor'); return {title: g.querySelector('h2').textContent, link: g.querySelector('[data-mh-house]').textContent, sync: !!g.querySelector('[data-mh-sync]'), room: g.querySelector('[data-me-roomform] input[name=name]').value, tabs: [...g.querySelectorAll('[data-me-floor]')].map(b => b.textContent.trim()), active: g.querySelector('[data-me-floor][aria-selected=true]')?.textContent.trim(), imgs: g.querySelectorAll('.h-me-rooms img, .h-me-mplan img').length, txt: g.querySelector('.h-me-rooms').textContent}; });
            assert.match(e.title, /Musée de la maison MAZAUD/); assert.match(e.link, /Bâti dans 🏠 Maison MAZAUD/); assert.ok(e.sync); assert.equal(e.room, 'Cuisine d’été');
            assert.deepEqual(e.tabs, ['Cave', 'Rez-de-chaussée', '1er étage']); assert.equal(e.active, 'Rez-de-chaussée'); assert.equal(e.imgs, 0); assert.ok(e.txt.includes(EVIL));
            assert.equal((await p.evaluate(() => window.LCNDA_APP.api('museum_houses'))).museums.length, before + 1);
            await toastUndo();
            assert.equal((await p.evaluate(() => window.LCNDA_APP.api('museum_houses'))).museums.length, before, '↶ Annuler retire le musée bâti');
        });
        let built = 0;
        await t('⟳ Reprendre les changements de la maison (Lié) : la pièce supprimée vide sa salle dans la Réserve', async () => {
            const h = S.house;
            const r = await post('museum_from_house', {house_id: h, mode: 'link', where: 'new', floors: ['f0', 'f1', 'fc'], names: true, doors: true, stairs: true, colors: false}); assert.ok(r.id, JSON.stringify(r)); built = r.id;
            const m = (await api('museum', {id: built})).museum, bureau = m.rooms.find(x => x.name === 'Bureau');
            await post('save_museum_item', {room_id: bureau.id, kind: 'text', title: 'Le carnet de VALOMBRE', in_tour: 1});
            const hd = (await api('house', {id: h})).house; hd.floors[0].rooms = hd.floors[0].rooms.filter(x => x.id !== 'rn');
            assert.ok((await post('save_house', {id: h, name: 'Maison MAZAUD', place_text: 'Saint-Flour', period: 'vers 1880', house: hd})).id);
            await openEd(built); await p.click('#h-museum-editor [data-mh-sync]'); await p.waitForSelector('#h-museum-editor[open] [data-mh-sync]'); await sleep(900);
            const m2 = (await api('museum', {id: built})).museum, res = m2.rooms.find(x => x.settings.reserve);
            assert.ok(!m2.rooms.some(x => x.name === 'Bureau')); assert.ok(res); assert.deepEqual(res.items.map(i => i.title), ['Le carnet de VALOMBRE']);
            assert.match(await p.$eval('#h-museum-editor .h-me-rooms', e => e.textContent), /Réserve/);
            await toastUndo();
            const m3 = (await api('museum', {id: built})).museum; assert.ok(m3.rooms.find(x => x.name === 'Bureau')?.items.some(i => i.title === 'Le carnet de VALOMBRE'), '↶ remet le Bureau et son objet');
        });
        await t('visite : de la cave, l’escalier monte au rez-de-chaussée ; aucune erreur pour chaque étage', async () => {
            const m = (await api('museum', {id: built})).museum, i = m.rooms.findIndex(x => Number(x.settings.level) === -1), st = m.rooms[i].items.find(x => x.kind === 'stairs');
            await closeAll(); await p.evaluate(([id, r]) => window.LCNDA_EXT.openMuseum(id, r), [built, i]); await p.waitForSelector('#h-museum-dialog .lm-tools'); await sleep(800);
            assert.match(await p.$eval('#h-museum-dialog [data-lm-room]', x => x.textContent), /Cave/);
            assert.equal(await p.evaluate(id => document.querySelector('#h-museum-dialog .h-museum-stage').lcndaMuseum.clickItem(id), st.id), 'stairs'); await sleep(500);
            assert.match(await p.$eval('#h-museum-dialog [data-lm-caption]', c => c.innerText), /Rez-de-chaussée/);
            const room = await p.evaluate(() => document.querySelector('#h-museum-dialog .h-museum-stage').lcndaMuseum.room()); assert.equal(m.rooms[room].settings.level, 0);
            await closeAll();
        });
        await t('depuis le Plan de maison : « 🏛️ En faire un musée… » ouvre la même fenêtre avec cette maison ; onglet Maison : lien ↗ vers le musée', async () => {
            await closeAll(); await p.evaluate(id => window.LCNDA_EXT.openHouse({id}), S.house); await p.waitForSelector('.h-hs-dlg[open] [data-hs-cmd="museum"]', {timeout: 20000}); await sleep(600);
            await p.click('.h-hs-dlg [data-hs-tab="house"]'); await sleep(900);
            const pane = await p.evaluate(() => { const s = document.querySelector('.h-hs-dlg [data-mh-fromhouse]')?.closest('.h-mh-hp'); return s ? [...s.querySelectorAll('[data-mh-museum]')].map(b => b.textContent) : null; });
            assert.ok(pane, 'section 🏛️ dans l’onglet Maison'); assert.ok(pane.some(x => /Musée de la maison MAZAUD/.test(x)), JSON.stringify(pane));
            await p.click('.h-hs-dlg [data-hs-cmd="museum"]'); await p.waitForSelector('#h-mh-dialog[open] [data-mh-floor]');
            assert.equal(Number(await p.$eval('#h-mh-dialog [data-mh-house-pick]', s => s.value)), S.house);
            assert.match(await p.$eval('#h-mh-dialog', g => g.textContent), /Déjà bâti dans cette maison/);
            await p.click('#h-mh-dialog [data-mh-museum]'); await p.waitForSelector('#h-museum-editor[open] [data-mh-house]'); await sleep(400);
            await p.click('#h-museum-editor [data-mh-house]'); await sleep(1200); // ↗ retour vers la maison
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('.h-hs-dlg[open] [data-hs-name]')].some(i => i.value === 'Maison MAZAUD')));
            await closeAll();
        });
        await t('une maison pas encore enregistrée : on le dit (pas de fenêtre)', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openHouse({})); await p.waitForSelector('.h-hs-dlg[open] [data-hs-cmd="museum"]'); await p.click('.h-hs-dlg[open] [data-hs-cmd="museum"]'); await sleep(500);
            assert.equal(await p.$('#h-mh-dialog'), null); assert.match(await p.$eval('#toast-region', e => e.textContent), /Enregistre d’abord la maison/);
            await closeAll();
        });
        await t('390 px, clair puis sombre : la fenêtre et l’aménagement ne débordent pas', async () => {
            await p.setViewportSize({width: 390, height: 844});
            for (const theme of ['light', 'dark']) {
                await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
                await openEd(built); assert.deepEqual(await noOverflow('#h-museum-editor .h-me-side'), [], theme + ' aménagement');
                await p.click('#h-museum-editor [data-mh-build]'); await p.waitForSelector('#h-mh-dialog[open] [data-mh-floor]'); await sleep(400);
                assert.deepEqual(await noOverflow('#h-mh-dialog'), [], theme + ' fenêtre');
                if (theme === 'dark') { const bg = await p.$eval('#h-mh-dialog .h-mh-warn', e => getComputedStyle(e).backgroundColor); assert.equal(bg, 'rgb(45, 38, 22)'); }
                await closeAll();
            }
            await p.setViewportSize({width: 1300, height: 950}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('sécurité : POST sans jeton refusé ; consultation (kiosque) : bâtir et ⟳ refusés côté serveur, pas de bouton', async () => {
            const noCsrf = await p.evaluate(async h => { const r = await fetch('api.php?action=museum_from_house', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({house_id: h})}); return r.status; }, S.house);
            assert.ok(noCsrf >= 400, String(noCsrf));
            await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseumEditor && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            const n0 = (await api('museum_houses')).museums.length;
            const a = await post('museum_from_house', {house_id: S.house, mode: 'copy', where: 'new'}), b = await post('museum_house_sync', {museum_id: built}), c = await post('museum_house_undo', {undo: 1});
            [a, b, c].forEach(x => assert.match(String(x.error || ''), /consultation/i, JSON.stringify(x)));
            assert.equal((await api('museum_houses')).museums.length, n0);
            await p.evaluate(id => window.LCNDA_EXT.openMuseumEditor(id, 0), built); await p.waitForSelector('#h-museum-editor[open]'); await sleep(400);
            assert.equal(await p.$('#h-museum-editor [data-mh-build]'), null); assert.ok(await p.$('#h-museum-editor [data-mh-house]'), 'le lien ↗ reste'); await closeAll();
            await p.evaluate(() => window.LCNDA_EXT.openMuseumFromHouse({houseId: 1})); await sleep(400); assert.equal(await p.$('#h-mh-dialog'), null);
            await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, {method: 'POST', body: {password: 'secret-1234'}}));
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.openMuseumEditor && !document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
        });
        await t('aucune erreur JavaScript, aucune requête hors de 127.0.0.1', () => {
            assert.deepEqual(errors.filter(e => !/Mode consultation|consultation/.test(e)), []); assert.deepEqual(outside, []);
        });
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await B.stop(); }
    console.log(fails ? `\n${fails} échec(s) sur ${fails + count}.` : `\n${count} vérifications réussies.`);
    process.exit(fails ? 1 : 0);
})();
