<?php
declare(strict_types=1);

/*
 * 📁 Ranger les recueils (Documents › Recueils) : des dossiers et sous-dossiers à soi (recueil_folders, à toute profondeur ;
 * recueils.folder_id), et le classement automatique « par service et série » qui se lit dans les colonnes déjà là
 * (recueils.archive_service_id, recueils.series, recueils.reference = la cote ; la série se déduit de la cote, archive_series_of()).
 *  - GET  recueils (lib/recueils.php) : chaque recueil porte folder_id, archive_service_id, series, service ; en plus « folders » ;
 *  - POST save_recueil_folder {id?, name?, parent_id?} : créer, renommer, déplacer (jamais dans lui-même ni dans un de ses sous-dossiers) ;
 *  - POST delete_recueil_folder {id} : le dossier et ses sous-dossiers ; leurs recueils vont « Sans dossier » ; renvoie restore ;
 *  - POST restore_recueil_folder {restore} : ↶ Annuler ;
 *  - POST move_recueils {ids, folder_id} | {moves: [[id, folder_id]]} : ranger ; renvoie moves (l'avant, pour ↶ Annuler) ;
 *  - POST classify_recueils {ids, service_id, series} | {classes: [[id, service_id, series]]} : glisser sur un service ou une série.
 * Table et colonne posées à la première demande (recueil_dossiers_ensure, rejouable, comme recueil_fiche_ensure). Écran : assets/js/heritage-recueil-dossiers.js. Essai : tests/test-recueils-dossiers.js.
 */

/** la table et la colonne (rejouable) */
function recueil_dossiers_install(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS recueil_folders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        parent_id INTEGER,
        name TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueil_folders_parent ON recueil_folders(parent_id)');
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='recueils'")->fetchColumn()) { return; }
    if (function_exists('recueil_fiche_install')) { recueil_fiche_install($pdo); }
    $have = array_column($pdo->query('PRAGMA table_info(recueils)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('folder_id', $have, true)) { $pdo->exec('ALTER TABLE recueils ADD COLUMN folder_id INTEGER'); }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_recueils_folder ON recueils(folder_id)');
}

function recueil_dossiers_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    recueil_dossiers_install($pdo);
    $done = true;
}

/** @return list<array{id:int,parent_id:?int,name:string,position:int}> */
function recueil_folders_list(PDO $pdo): array
{
    if (!db_table_exists($pdo, 'recueil_folders')) { return []; } // 🔒 une lecture ne crée rien : les dossiers naissent au premier rangement (POST)
    recueil_dossiers_ensure($pdo);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'parent_id' => $r['parent_id'] !== null ? (int) $r['parent_id'] : null, 'name' => (string) $r['name'], 'position' => (int) $r['position']],
        $pdo->query('SELECT id, parent_id, name, position FROM recueil_folders ORDER BY position, name COLLATE NOCASE, id')->fetchAll(PDO::FETCH_ASSOC));
}

/** un dossier et tous ses sous-dossiers (ids) */
function recueil_folder_subtree(PDO $pdo, int $id): array
{
    $kids = [];
    foreach ($pdo->query('SELECT id, parent_id FROM recueil_folders')->fetchAll(PDO::FETCH_ASSOC) as $r) { $kids[(int) $r['parent_id']][] = (int) $r['id']; }
    $out = []; $todo = [$id];
    while ($todo) { $x = array_pop($todo); if (isset($out[$x])) { continue; } $out[$x] = true; foreach ($kids[$x] ?? [] as $k) { $todo[] = $k; } }
    return array_keys($out);
}

function recueil_folder_exists(PDO $pdo, int $id): bool
{
    $s = $pdo->prepare('SELECT 1 FROM recueil_folders WHERE id=?'); $s->execute([$id]);
    return (bool) $s->fetchColumn();
}

function save_recueil_folder(PDO $pdo, array $data): array
{
    recueil_dossiers_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    $name = array_key_exists('name', $data) ? mb_substr(trim(safe_text((string) ($data['name'] ?? ''))), 0, 120) : null;
    $parent = array_key_exists('parent_id', $data) ? (safe_int($data['parent_id'] ?? 0) ?: null) : false;
    if ($parent && !recueil_folder_exists($pdo, $parent)) { throw new RuntimeException('Dossier introuvable.'); }
    if (!$id) {
        if ($name === null || $name === '') { throw new RuntimeException('Donne un nom au dossier.'); }
        $p = $parent ?: null;
        $pos = (int) $pdo->query('SELECT COALESCE(MAX(position), 0) + 1 FROM recueil_folders')->fetchColumn();
        $pdo->prepare('INSERT INTO recueil_folders(parent_id, name, position) VALUES(?,?,?)')->execute([$p, $name, $pos]);
        return ['id' => (int) $pdo->lastInsertId(), 'created' => true];
    }
    $s = $pdo->prepare('SELECT id, parent_id, name FROM recueil_folders WHERE id=?'); $s->execute([$id]);
    $before = $s->fetch(PDO::FETCH_ASSOC);
    if (!$before) { throw new RuntimeException('Dossier introuvable.'); }
    $set = [];
    if ($name !== null) { if ($name === '') { throw new RuntimeException('Donne un nom au dossier.'); } $set['name'] = $name; }
    if ($parent !== false) {
        if ($parent && in_array($parent, recueil_folder_subtree($pdo, $id), true)) { throw new RuntimeException('Un dossier ne peut pas aller dans lui-même ni dans un de ses sous-dossiers.'); }
        $set['parent_id'] = $parent;
    }
    if ($set) { $pdo->prepare('UPDATE recueil_folders SET ' . implode(', ', array_map(static fn($k) => "$k=?", array_keys($set))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($set), $id]); }
    return ['id' => $id, 'before' => ['id' => $id, 'name' => (string) $before['name'], 'parent_id' => $before['parent_id'] !== null ? (int) $before['parent_id'] : 0]];
}

function delete_recueil_folder(PDO $pdo, array $data): array
{
    recueil_dossiers_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    if (!$id || !recueil_folder_exists($pdo, $id)) { throw new RuntimeException('Dossier introuvable.'); }
    $ids = recueil_folder_subtree($pdo, $id);
    $in = implode(',', array_map('intval', $ids));
    $folders = $pdo->query("SELECT id, parent_id, name, position, created_at FROM recueil_folders WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC);
    $moves = array_map(static fn($r) => [(int) $r['id'], (int) $r['folder_id']], $pdo->query("SELECT id, folder_id FROM recueils WHERE folder_id IN ($in)")->fetchAll(PDO::FETCH_ASSOC));
    $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
    try {
        $pdo->exec("UPDATE recueils SET folder_id=NULL WHERE folder_id IN ($in)");
        $pdo->exec("DELETE FROM recueil_folders WHERE id IN ($in)");
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own) { $pdo->rollBack(); } throw $e; }
    return ['deleted' => count($ids), 'recueils' => count($moves), 'restore' => ['folders' => $folders, 'moves' => $moves]];
}

function restore_recueil_folder(PDO $pdo, array $data): array
{
    recueil_dossiers_ensure($pdo);
    $r = is_array($data['restore'] ?? null) ? $data['restore'] : [];
    $folders = is_array($r['folders'] ?? null) ? array_slice($r['folders'], 0, 2000) : [];
    $ins = $pdo->prepare('INSERT OR IGNORE INTO recueil_folders(id, parent_id, name, position, created_at) VALUES(?,?,?,?,?)');
    $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
    try {
        foreach ($folders as $f) {
            if (!is_array($f) || !safe_int($f['id'] ?? 0)) { continue; }
            $ins->execute([safe_int($f['id']), safe_int($f['parent_id'] ?? 0) ?: null, mb_substr(safe_text((string) ($f['name'] ?? '')), 0, 120) ?: '…', (int) ($f['position'] ?? 0), (string) ($f['created_at'] ?? date('Y-m-d H:i:s'))]);
        }
        // un parent disparu entre-temps : le dossier revient en haut
        $pdo->exec('UPDATE recueil_folders SET parent_id=NULL WHERE parent_id IS NOT NULL AND parent_id NOT IN (SELECT id FROM recueil_folders)');
        $up = $pdo->prepare('UPDATE recueils SET folder_id=? WHERE id=? AND folder_id IS NULL');
        foreach (is_array($r['moves'] ?? null) ? array_slice($r['moves'], 0, 5000) : [] as $m) { if (is_array($m) && count($m) >= 2) { $up->execute([safe_int($m[1]) ?: null, safe_int($m[0])]); } }
        if ($own) { $pdo->commit(); }
    } catch (Throwable $e) { if ($own) { $pdo->rollBack(); } throw $e; }
    return ['ok' => true];
}

/** ranger des recueils dans un dossier (ou « Sans dossier » : folder_id 0) */
function move_recueils(PDO $pdo, array $data): array
{
    recueil_dossiers_ensure($pdo);
    $pairs = [];
    if (is_array($data['moves'] ?? null)) {
        foreach (array_slice($data['moves'], 0, 5000) as $m) { if (is_array($m) && count($m) >= 2) { $pairs[] = [safe_int($m[0]), safe_int($m[1])]; } }
    } else {
        $to = safe_int($data['folder_id'] ?? 0);
        foreach (array_slice(is_array($data['ids'] ?? null) ? $data['ids'] : [], 0, 5000) as $rid) { $pairs[] = [safe_int($rid), $to]; }
    }
    $get = $pdo->prepare('SELECT folder_id FROM recueils WHERE id=?');
    $up = $pdo->prepare('UPDATE recueils SET folder_id=? WHERE id=?');
    $before = [];
    foreach ($pairs as [$rid, $fid]) {
        if (!$rid) { continue; }
        $get->execute([$rid]); $old = $get->fetch(PDO::FETCH_ASSOC);
        if (!$old) { continue; }
        if ($fid && !recueil_folder_exists($pdo, $fid)) { throw new RuntimeException('Dossier introuvable.'); }
        $before[] = [$rid, (int) $old['folder_id']];
        $up->execute([$fid ?: null, $rid]);
    }
    return ['moved' => count($before), 'moves' => $before];
}

/** glisser un recueil sur un service (et une série) du classement automatique */
function classify_recueils(PDO $pdo, array $data): array
{
    recueil_dossiers_ensure($pdo);
    $rows = [];
    if (is_array($data['classes'] ?? null)) {
        foreach (array_slice($data['classes'], 0, 5000) as $c) { if (is_array($c) && count($c) >= 3) { $rows[] = [safe_int($c[0]), safe_int($c[1]), (string) $c[2], true]; } }
    } else {
        $sid = safe_int($data['service_id'] ?? 0);
        $series = array_key_exists('series', $data) && $data['series'] !== null ? (string) $data['series'] : null;
        foreach (array_slice(is_array($data['ids'] ?? null) ? $data['ids'] : [], 0, 5000) as $rid) { $rows[] = [safe_int($rid), $sid, $series, $series !== null]; }
    }
    $get = $pdo->prepare('SELECT archive_service_id, series FROM recueils WHERE id=?');
    $before = [];
    foreach ($rows as [$rid, $sid, $series, $withSeries]) {
        if (!$rid) { continue; }
        $get->execute([$rid]); $old = $get->fetch(PDO::FETCH_ASSOC);
        if (!$old) { continue; }
        if ($sid && function_exists('archive_service_row') && !archive_service_row($pdo, $sid)) { throw new RuntimeException('Service d’archives introuvable.'); }
        $before[] = [$rid, (int) $old['archive_service_id'], (string) $old['series']];
        if ($withSeries) { $pdo->prepare('UPDATE recueils SET archive_service_id=?, series=? WHERE id=?')->execute([$sid ?: null, mb_substr(safe_text((string) $series), 0, 200), $rid]); }
        else { $pdo->prepare('UPDATE recueils SET archive_service_id=? WHERE id=?')->execute([$sid ?: null, $rid]); }
    }
    return ['moved' => count($before), 'classes' => $before];
}

/** pour la liste : le nom des services d'archives (id → {id, name, short_name}) */
function recueil_dossiers_services(PDO $pdo): array
{
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='archive_services'")->fetchColumn()) { return []; }
    $out = [];
    foreach ($pdo->query('SELECT id, name, short_name, series_text FROM archive_services ORDER BY name COLLATE NOCASE')->fetchAll(PDO::FETCH_ASSOC) as $s) {
        $out[(int) $s['id']] = ['id' => (int) $s['id'], 'name' => (string) $s['name'], 'short_name' => (string) $s['short_name'],
            'series' => function_exists('archive_service_series') ? array_map(static fn($x) => ['code' => $x['code'], 'label' => $x['label']], archive_service_series((string) ($s['series_text'] ?? ''))) : []];
    }
    return $out;
}
