'use strict';
/**
 * ⏳ Deux écritures en même temps s'attendent : « La base est occupée » n'est jamais répondu tout de suite.
 * La page écrit souvent plusieurs choses à la fois (une annulation, un réglage, la liste des fiches ouvertes…). SQLite attend son tour
 * (busy_timeout)… sauf si une lecture est restée ouverte sur la même connexion : il refuse alors net.
 *       node tests/test-base-occupee.js                                     (base et familles inventées ; sans navigateur)
 *
 *  1. tout le code PHP est relu (tests/lib/lectures-ouvertes.php) : aucune lecture n'est ouverte quand une écriture commence ;
 *  2. pour de vrai : quelqu'un d'autre écrit pendant une demi-seconde ; des annulations et des enregistrements demandés à ce moment-là
 *     attendent et réussissent. Le témoin : avec une lecture ouverte, la même écriture est bien refusée tout de suite.
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const R = require('./robot-maladroit.js');
const { findPhp, devBundledPhp } = require('../electron/php-server');

const racine = path.resolve(__dirname, '..'), php = findPhp([devBundledPhp()]) || 'php';
let bons = 0, rates = 0;
const essai = async (nom, f) => { try { await f(); bons++; console.log('  ✓ ' + nom); } catch (e) { rates++; console.log('  ✗ ' + nom + '\n    ' + String(e.stack || e).split('\n').slice(0, 9).join('\n    ')); } };

/** le même temps, une autre écriture qui dure : lancée, on attend qu'elle tienne la base, puis on joue le code demandé */
const PENDANT = `
  $tient = static function (): array {
      $p = proc_open([PHP_BINARY, '-r', '$b = new PDO("sqlite:" . $argv[1]); $b->setAttribute(3, 2); $b->exec("PRAGMA busy_timeout = 20000"); $b->exec("BEGIN IMMEDIATE"); $b->exec("UPDATE persons SET updated_at=updated_at WHERE id=(SELECT min(id) FROM persons)"); echo "tenu\\n"; flush(); usleep(500000); $b->exec("COMMIT");', '--', DB_PATH], [1 => ['pipe', 'w']], $sortie);
      fgets($sortie[1]); return [$p, $sortie];
  };
  $pendant = static function (callable $f) use ($tient): array {
      [$p] = $tient(); $t = microtime(true);
      try { $r = $f(); $dit = 'fait'; } catch (Throwable $e) { $r = null; $dit = $e->getMessage(); }
      $ms = (int) round((microtime(true) - $t) * 1000); proc_close($p); return ['dit' => $dit, 'ms' => $ms, 'r' => $r];
  };`;

(async () => {
    await essai('tout le code de l’app : aucune lecture ouverte quand une écriture commence', async () => {
        const r = spawnSync(php, [path.join(__dirname, 'lib/lectures-ouvertes.php'), racine], { encoding: 'utf8', maxBuffer: 1 << 26 });
        const j = JSON.parse(r.stdout); assert.ok(j.fonctions > 8000 && j.ecrivent > 150, 'le code a bien été lu : ' + JSON.stringify([j.fonctions, j.ecrivent]));
        assert.deepEqual(j.ouvertes, [], 'fermer la lecture dès que la ligne est lue : $s->closeCursor()');
    });
    const B = await R.start({ base: 'famille', browser: false, workers: 3 });
    try {
        const joue = code => JSON.parse(B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'tests/api_functions.php'; $pdo = db(); ${PENDANT} ${code}`).trim().split('\n').pop());
        await essai('le témoin : lecture ouverte → refusée tout de suite ; lecture fermée → elle attend, même si l’écriture groupée commence par lire', async () => {
            const [ouverte, fermee] = joue(`$une = static function (bool $ouverte) use ($pdo, $pendant): array {
                $s = $pdo->prepare('SELECT id FROM persons WHERE id > ?'); $s->execute([0]); $s->fetch(); if (!$ouverte) { $s->closeCursor(); }
                $r = $pendant(static function () use ($pdo): void { $pdo->beginTransaction(); $pdo->query('SELECT count(*) FROM persons')->fetchColumn(); $pdo->exec('UPDATE persons SET updated_at=updated_at WHERE id=1'); $pdo->commit(); });
                if ($pdo->inTransaction()) { $pdo->rollBack(); } return $r; };
              echo json_encode([$une(true), $une(false)]);`);
            assert.match(ouverte.dit, /locked/, JSON.stringify(ouverte)); assert.ok(ouverte.ms < 200, 'tout de suite : ' + ouverte.ms + ' ms');
            assert.equal(fermee.dit, 'fait', JSON.stringify(fermee)); assert.ok(fermee.ms >= 200, 'elle a attendu : ' + fermee.ms + ' ms');
        });
        const CAS = {
            'un colis repris (↶)': ["require_once 'lib/colis.php'; colis_schema($pdo); $pdo->exec(\"INSERT INTO colis_log(dir, colis_id, state, undo_json, items_json) VALUES('recv', 'essai', 'ok', '{\\\"steps\\\":[]}', '{}')\"); $id = (int) $pdo->lastInsertId();", 'colis_undo_log($pdo, $id)'],
            'un import d’archives annulé (↶)': ["require_once 'lib/sources_ouvertes.php'; so_schema($pdo); $pdo->exec(\"INSERT INTO so_imports(batch, person_id, kind, ids, before_json) VALUES('essai', 1, 'essai', '{}', '{}')\");", "so_undo($pdo, ['batch' => 'essai'])"],
            'un trésor remis (↶)': ["require_once 'lib/tresors.php'; tresor_trash_ensure($pdo); $pdo->exec(\"INSERT INTO tresor_trash(token, what, rows_json) VALUES('essai', 'item', '{}')\");", "tresor_trash_restore($pdo, 'essai')"],
            'les profils d’une fiche': ["require_once 'lib/art_engine.php'; require_once 'lib/profils.php'; art_ensure($pdo);", "profils_set_many($pdo, ['person_id' => 1, 'flags' => ['show_military_block' => 1]])"],
        };
        for (const [nom, [avant, code]] of Object.entries(CAS)) {
            await essai(`${nom} pendant une autre écriture : attend son tour et réussit`, async () => {
                const j = joue(`${avant} $r = $pendant(static fn() => ${code}); unset($r['r']); echo json_encode($r);`);
                assert.equal(j.dit, 'fait', JSON.stringify(j)); assert.ok(j.ms >= 200, 'il a attendu : ' + j.ms + ' ms');
            });
        }
        await essai('par l’app : « ↶ Annuler » un colis pendant que la page enregistre autre chose', async () => {
            const url = B.url.replace(/#.*$/, '').replace(/index\.php$/, '').replace(/\/$/, '');
            const id = Number(B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/colis.php'; colis_schema($pdo); $pdo->exec("INSERT INTO colis_log(dir, colis_id, state, undo_json, items_json) VALUES('recv', 'essai-2', 'ok', '{\\"steps\\":[]}', '{}')"); echo $pdo->lastInsertId();`).trim());
            const b = await fetch(url + '/api.php?action=bootstrap'), cookie = b.headers.getSetCookie().map(c => c.split(';')[0]).join('; '), csrf = (await b.json()).csrf;
            const post = (action, corps) => fetch(`${url}/api.php?action=${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ ...corps, csrf }) });
            const autre = spawn(php, ['-r', '$b = new PDO("sqlite:" . $argv[1]); $b->setAttribute(3, 2); $b->exec("BEGIN IMMEDIATE"); $b->exec("UPDATE persons SET updated_at=updated_at WHERE id=1"); echo "tenu\n"; usleep(600000); $b->exec("COMMIT");', '--', B.php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; echo DB_PATH;`).trim()]);
            await new Promise(ok => autre.stdout.once('data', ok));
            const t = Date.now(), r = await post('colis_undo', { log_id: id }), j = await r.json();
            assert.equal(r.status, 200, JSON.stringify(j)); assert.ok(Date.now() - t >= 200, 'il a attendu');
        });
    } finally { await B.stop(); }
    console.log(rates ? `\n${rates} échec(s)` : `\n${bons} vérifications : deux écritures en même temps s’attendent`);
    process.exit(rates ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
