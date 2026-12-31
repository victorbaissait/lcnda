<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors — 🪄 « Mes trésors » : les trésors que l'on fabrique soi-même, morceau par morceau (écran : assets/js/heritage-tresors-mes*.js).
 * Seule la FORME est gardée ici (les morceaux, leurs réglages, le design) : les données viennent de l'arbre à chaque ouverture.
 *
 *   GET  api.php?action=tresors_mes                → {items: [{id, name, icon, data, created_at, updated_at, versions}]}
 *   GET  api.php?action=tresors_mes&versions=ID    → {versions: [{id, label, created_at}]} (la plus récente d'abord, 30 au plus)
 *   GET  api.php?action=tresors_mes&bloc=ID&person_id=N → {bloc: {name, icon, fields, entries}} (⭐ un bloc de « Mes blocs » d'une fiche ;
 *        jamais pour une personne vivante ou confidentielle en consultation, ni un bloc caché pour elle)
 *   POST api.php?action=tresor_mes_write {op: save, item: {id?, name, icon, data}, session, label}
 *        → {ok, id, updated_at} ; une version par séance de travail (session : un mot tiré au hasard à l'ouverture de l'atelier),
 *        les 30 dernières gardées
 *   POST {op: delete, id} → {ok, undo} ; {op: restore, undo} (↶ Annuler, 24 h : tresor_trash de lib/tresors.php)
 *   POST {op: revert, id, version} → {ok, data} : la version choisie redevient le trésor ; une version « ↺ Revenu à… » est ajoutée
 *        (la version d'avant reste dans la liste : rien ne se perd)
 *
 * Deux tables créées à la demande (tresor_mes_ensure, aucune migration numérotée). Mode consultation : lecture seule (kiosk_guard).
 */

require_once __DIR__ . '/tresors.php';

const TRESOR_MES_MAX_VERSIONS = 30;

function tresor_mes_ensure(PDO $pdo): void
{
    static $done = false; if ($done) { return; }
    if (tresor_kiosk()) { // en consultation, rien ne s'écrit : sans table, la liste est vide
        $done = true; return;
    }
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_mes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS tresor_mes_versions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tresor_id INTEGER NOT NULL,
        session TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '',
        name TEXT NOT NULL DEFAULT '',
        icon TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_tresor_mes_versions ON tresor_mes_versions(tresor_id, id)');
    $done = true;
}

function tresor_mes_has(PDO $pdo): bool
{
    return (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='tresor_mes'")->fetchColumn();
}

/** une icône : un emoji seulement (au plus 4 caractères, sans lettres ni chiffres ni balises) */
function tresor_mes_icon(string $v): string
{
    $v = trim($v); $v = mb_substr($v, 0, 8);
    if ($v === '' || preg_match('/[\p{L}\p{N}<>&"\'\s]/u', $v)) { return '🪄'; }
    return $v;
}

function tresor_mes_row(array $r, int $versions = 0): array
{
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'icon' => (string) $r['icon'], 'data' => json_decode((string) $r['data_json'], true) ?: new stdClass(),
        'created_at' => (string) $r['created_at'], 'updated_at' => (string) $r['updated_at'], 'versions' => $versions];
}

function tresor_mes_list(PDO $pdo): array
{
    if (!tresor_mes_has($pdo)) { return []; }
    $nv = [];
    foreach ($pdo->query('SELECT tresor_id, COUNT(*) AS n FROM tresor_mes_versions GROUP BY tresor_id') as $r) { $nv[(int) $r['tresor_id']] = (int) $r['n']; }
    return array_map(static fn(array $r) => tresor_mes_row($r, $nv[(int) $r['id']] ?? 0), $pdo->query('SELECT * FROM tresor_mes ORDER BY id LIMIT 500')->fetchAll(PDO::FETCH_ASSOC));
}

function tresor_mes_versions(PDO $pdo, int $id): array
{
    if (!tresor_mes_has($pdo)) { return []; }
    $st = $pdo->prepare('SELECT id, label, created_at FROM tresor_mes_versions WHERE tresor_id=? ORDER BY id DESC LIMIT ' . TRESOR_MES_MAX_VERSIONS); $st->execute([$id]);
    return array_map(static fn(array $r) => ['id' => (int) $r['id'], 'label' => (string) $r['label'], 'created_at' => (string) $r['created_at']], $st->fetchAll(PDO::FETCH_ASSOC));
}

/** garde une version (une par séance : la même séance remplace sa version), puis n'en garde que les 30 dernières */
function tresor_mes_keep_version(PDO $pdo, int $id, string $session, string $label, string $name, string $icon, string $data): void
{
    $last = $pdo->prepare('SELECT id, session FROM tresor_mes_versions WHERE tresor_id=? ORDER BY id DESC LIMIT 1'); $last->execute([$id]); $l = $last->fetch(PDO::FETCH_ASSOC);
    if ($l && $session !== '' && $l['session'] === $session) {
        $pdo->prepare('UPDATE tresor_mes_versions SET label=?, name=?, icon=?, data_json=?, created_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$label, $name, $icon, $data, (int) $l['id']]);
    } else {
        $pdo->prepare('INSERT INTO tresor_mes_versions(tresor_id, session, label, name, icon, data_json) VALUES(?,?,?,?,?,?)')->execute([$id, $session, $label, $name, $icon, $data]);
    }
    $pdo->prepare('DELETE FROM tresor_mes_versions WHERE tresor_id=? AND id NOT IN (SELECT id FROM tresor_mes_versions WHERE tresor_id=? ORDER BY id DESC LIMIT ' . TRESOR_MES_MAX_VERSIONS . ')')->execute([$id, $id]);
}

function tresor_mes_save(PDO $pdo, array $item, string $session, string $label): array
{
    tresor_mes_ensure($pdo);
    $id = (int) ($item['id'] ?? 0);
    $name = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) ($item['name'] ?? ''))), 0, 120); if ($name === '') { $name = 'Mon trésor'; }
    $icon = tresor_mes_icon((string) ($item['icon'] ?? ''));
    $data = json_encode(tresor_clean_data(is_array($item['data'] ?? null) ? $item['data'] : []), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
    if (strlen($data) > 2000000) { throw new LcndaBadInput('Ce trésor est trop gros (un dessin trop lourd ?).'); }
    $session = mb_substr(preg_replace('/[^\w\-]/', '', $session), 0, 40);
    $label = mb_substr(trim($label), 0, 160);
    if ($id > 0) {
        $ok = $pdo->prepare('SELECT 1 FROM tresor_mes WHERE id=?'); $ok->execute([$id]); if (!$ok->fetchColumn()) { throw new LcndaBadInput('Trésor introuvable.'); }
        $pdo->prepare('UPDATE tresor_mes SET name=?, icon=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$name, $icon, $data, $id]);
    } else {
        $pdo->prepare('INSERT INTO tresor_mes(name, icon, data_json) VALUES(?,?,?)')->execute([$name, $icon, $data]);
        $id = (int) $pdo->lastInsertId();
        if ($label === '') { $label = 'Créé'; }
    }
    tresor_mes_keep_version($pdo, $id, $session, $label !== '' ? $label : 'Changé', $name, $icon, $data);
    $u = $pdo->prepare('SELECT updated_at FROM tresor_mes WHERE id=?'); $u->execute([$id]);
    return ['ok' => true, 'id' => $id, 'updated_at' => (string) $u->fetchColumn()];
}

function tresor_mes_revert(PDO $pdo, int $id, int $version): array
{
    tresor_mes_ensure($pdo);
    $st = $pdo->prepare('SELECT * FROM tresor_mes_versions WHERE id=? AND tresor_id=?'); $st->execute([$version, $id]); $v = $st->fetch(PDO::FETCH_ASSOC);
    if (!$v) { throw new LcndaBadInput('Version introuvable.'); }
    $pdo->prepare('UPDATE tresor_mes SET name=?, icon=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$v['name'], $v['icon'], $v['data_json'], $id]);
    $when = heure_note((string) $v['created_at']);
    tresor_mes_keep_version($pdo, $id, 'rv' . bin2hex(random_bytes(4)), '↺ Revenu à la version du ' . $when, (string) $v['name'], (string) $v['icon'], (string) $v['data_json']);
    $r = $pdo->prepare('SELECT * FROM tresor_mes WHERE id=?'); $r->execute([$id]);
    return ['ok' => true, 'item' => tresor_mes_row($r->fetch(PDO::FETCH_ASSOC), count(tresor_mes_versions($pdo, $id)))];
}

/** ⭐ un bloc de « Mes blocs » rempli sur une fiche : les lignes, pour un morceau de trésor */
function tresor_mes_bloc(PDO $pdo, int $blockId, int $personId): array
{
    if ($blockId <= 0 || $personId <= 0 || !function_exists('custom_blocks_for_person')) { return ['bloc' => null]; }
    if (isset(tresor_hidden_people($pdo)[$personId])) { return ['bloc' => null]; } // consultation : ni vivants ni fiches confidentielles
    foreach (custom_blocks_for_person($pdo, $personId) as $d) {
        if ((int) $d['id'] !== $blockId) { continue; }
        $fields = array_map(static fn($f) => ['key' => (string) $f['key'], 'label' => (string) ($f['label'] ?? $f['key']), 'type' => (string) ($f['type'] ?? 'text')], is_array($d['fields'] ?? null) ? $d['fields'] : []);
        $entries = [];
        foreach ($d['entries'] ?? [] as $e) {
            $row = [];
            foreach ($fields as $f) {
                $v = $e['data'][$f['key']] ?? '';
                if ($f['type'] === 'person') { $p = $e['people'][$f['key']] ?? null; $v = is_array($p) ? trim(($p['first_name'] ?? '') . ' ' . ($p['last_name'] ?? '')) : ''; }
                if (is_array($v)) { $v = implode(', ', array_map('strval', array_filter($v, 'is_scalar'))); }
                $row[$f['key']] = mb_substr((string) $v, 0, 400);
            }
            $entries[] = $row;
            if (count($entries) >= 50) { break; }
        }
        return ['bloc' => ['name' => (string) ($d['name'] ?? ''), 'icon' => (string) ($d['icon'] ?? ''), 'fields' => $fields, 'entries' => $entries]];
    }
    return ['bloc' => null];
}

function tresor_mes_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresors_mes') {
            if (isset($_GET['versions'])) { json_response(['versions' => tresor_mes_versions($pdo, safe_int($_GET['versions']))]); }
            if (isset($_GET['bloc'])) { json_response(tresor_mes_bloc($pdo, safe_int($_GET['bloc']), safe_int($_GET['person_id'] ?? 0))); }
            json_response(['items' => tresor_mes_list($pdo)]);
        }
        if ($isWrite && $action === 'tresor_mes_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'save') { json_response(tresor_mes_save($pdo, is_array($payload['item'] ?? null) ? $payload['item'] : [], (string) ($payload['session'] ?? ''), (string) ($payload['label'] ?? ''))); }
            if ($op === 'revert') { json_response(tresor_mes_revert($pdo, (int) ($payload['id'] ?? 0), (int) ($payload['version'] ?? 0))); }
            if ($op === 'delete') {
                tresor_mes_ensure($pdo); $id = (int) ($payload['id'] ?? 0);
                $ok = $pdo->prepare('SELECT 1 FROM tresor_mes WHERE id=?'); $ok->execute([$id]); if (!$ok->fetchColumn()) { throw new LcndaBadInput('Trésor introuvable.'); } $ok->closeCursor();
                $undo = tresor_trash_keep($pdo, 'tresor_mes', [['tresor_mes', 'id', $id], ['tresor_mes_versions', 'tresor_id', $id]]);
                $pdo->prepare('DELETE FROM tresor_mes_versions WHERE tresor_id=?')->execute([$id]);
                $pdo->prepare('DELETE FROM tresor_mes WHERE id=?')->execute([$id]);
                json_response(['ok' => true, 'undo' => $undo]);
            }
            if ($op === 'restore') { tresor_mes_ensure($pdo); json_response(tresor_trash_restore($pdo, (string) ($payload['undo'] ?? ''))); }
            throw new LcndaBadInput('Opération inconnue.');
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
