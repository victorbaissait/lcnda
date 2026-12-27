<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🧾 Tableur (interface : assets/js/heritage-tableur.js ; moteur commun : assets/js/app-tableur-engine.js) :
 * les classeurs (plusieurs feuilles, formules, mise en forme, validation…) gardés en JSON dans la table workbooks
 * (migration schema_v50). kind = 'book' (un classeur) ou 'template' (« Mes modèles »).
 * Le serveur ne calcule rien : il vérifie la forme et la taille, et tient un petit résumé (info) pour la liste.
 */

const WORKBOOK_MAX = 40000000;   // octets de JSON (≈ 10 000 lignes × 30 colonnes et leurs formules, largement)
const WORKBOOK_SHEETS_MAX = 200;

function workbook_ready(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    // ancienne base qui n'aurait pas encore la migration (copie ouverte à part) : même table que schema_v50
    $pdo->exec("CREATE TABLE IF NOT EXISTS workbooks (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'book' CHECK(kind IN ('book','template')),
        data_json TEXT NOT NULL DEFAULT '{}', info_json TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done = true;
}

/** « B12 » → [ligne (0…), colonne (0…)] ; null si ce n'est pas une adresse */
function workbook_addr(string $k): ?array
{
    if (!preg_match('/^([A-Z]{1,3})([1-9]\d{0,6})$/', $k, $m)) { return null; }
    $c = 0;
    foreach (str_split($m[1]) as $ch) { $c = $c * 26 + (ord($ch) - 64); }
    return [(int) $m[2] - 1, $c - 1];
}

/** le classeur reçu : forme vérifiée (feuilles, cellules, styles), tailles bornées ; renvoie [données nettoyées, résumé] */
function workbook_check(mixed $data): array
{
    if (!is_array($data) || !isset($data['sheets']) || !is_array($data['sheets']) || !array_is_list($data['sheets'])) {
        throw new RuntimeException('Classeur illisible : il manque ses feuilles.');
    }
    if (count($data['sheets']) < 1 || count($data['sheets']) > WORKBOOK_SHEETS_MAX) {
        throw new RuntimeException('Un classeur a de 1 à ' . WORKBOOK_SHEETS_MAX . ' feuilles.');
    }
    $sheets = []; $rows = 0; $cells = 0; $names = []; $preview = [];
    foreach ($data['sheets'] as $i => $sh) {
        if (!is_array($sh)) { throw new RuntimeException('Feuille illisible.'); }
        $name = mb_substr(trim(preg_replace('/[\[\]*?:\/\\\\]/u', ' ', (string) ($sh['name'] ?? '')) ?? ''), 0, 100);
        if ($name === '') { $name = 'Feuille ' . ($i + 1); }
        $cellsIn = $sh['cells'] ?? [];
        if (!is_array($cellsIn)) { $cellsIn = []; }
        $clean = []; $maxR = 0;
        foreach ($cellsIn as $k => $v) {
            $p = workbook_addr((string) $k);
            if (!$p) { continue; }
            if (is_array($v)) {
                $val = $v['v'] ?? null;
                if (!(is_null($val) || is_string($val) || is_int($val) || is_float($val) || is_bool($val))) { $val = null; }
                if (is_string($val) && mb_strlen($val) > 32767) { $val = mb_substr($val, 0, 32767); }
                $o = ['v' => $val];
                if (isset($v['s']) && is_int($v['s']) && $v['s'] > 0 && $v['s'] < 5000) { $o['s'] = $v['s']; }
                if (isset($v['ref']) && is_array($v['ref']) && in_array($v['ref']['kind'] ?? '', ['person', 'place', 'source'], true) && (int) ($v['ref']['id'] ?? 0) > 0) { $o['ref'] = ['kind' => $v['ref']['kind'], 'id' => (int) $v['ref']['id']]; }
                if (isset($v['note']) && is_string($v['note']) && $v['note'] !== '') { $o['note'] = mb_substr($v['note'], 0, 2000); }
                $clean[$k] = $o;
            } elseif (is_string($v) || is_int($v) || is_float($v) || is_bool($v)) {
                $clean[$k] = is_string($v) && mb_strlen($v) > 32767 ? mb_substr($v, 0, 32767) : $v;
            } else { continue; }
            if (++$cells > 2000000) { throw new RuntimeException('Classeur trop grand : plus de 2 millions de cellules.'); }
            $maxR = max($maxR, $p[0] + 1);
            if ($i === 0 && $p[0] < 3 && $p[1] < 3) {
                $raw = is_array($clean[$k]) ? $clean[$k]['v'] : $clean[$k];
                $preview[$p[0]][$p[1]] = is_string($raw) ? (str_starts_with($raw, '=') ? '' : mb_substr(ltrim($raw, "'"), 0, 30)) : (is_bool($raw) ? ($raw ? 'VRAI' : 'FAUX') : $raw);
            }
        }
        $out = ['id' => preg_match('/^[\w-]{1,30}$/', (string) ($sh['id'] ?? '')) ? (string) $sh['id'] : 's' . ($i + 1), 'name' => $name, 'cells' => (object) $clean];
        foreach (['cols', 'rows'] as $key) { $out[$key] = is_array($sh[$key] ?? null) ? (object) array_slice($sh[$key], 0, 200000, true) : new stdClass(); }
        foreach (['merges', 'cf', 'dv'] as $key) { $out[$key] = is_array($sh[$key] ?? null) && array_is_list($sh[$key]) ? array_slice($sh[$key], 0, $key === 'merges' ? 10000 : 60) : []; }
        $fz = is_array($sh['freeze'] ?? null) ? $sh['freeze'] : [];
        $out['freeze'] = ['r' => max(0, min(500, (int) ($fz['r'] ?? 0))), 'c' => max(0, min(100, (int) ($fz['c'] ?? 0)))];
        foreach (['color' => 'string', 'filter' => 'array'] as $key => $type) { if (isset($sh[$key]) && gettype($sh[$key]) === $type) { $out[$key] = $sh[$key]; } }
        if (!empty($sh['hidden'])) { $out['hidden'] = true; }
        if (!empty($sh['zebra'])) { $out['zebra'] = true; }
        // 🔒 feuille protégée (assets/js/heritage-tableur-v1a.js) : plages laissées libres, empreinte SHA-256 du mot de passe (facultatif)
        if (is_array($sh['protect'] ?? null) && !empty($sh['protect']['on'])) {
            $open = array_values(array_filter(array_map(static fn($r) => is_string($r) && preg_match('/^\$?[A-Z]{1,3}\$?\d{1,7}(:\$?[A-Z]{1,3}\$?\d{1,7})?$/', $r) ? $r : null, is_array($sh['protect']['open'] ?? null) ? array_slice($sh['protect']['open'], 0, 200) : [])));
            $hash = is_string($sh['protect']['hash'] ?? null) && preg_match('/^[0-9a-f]{64}$/', $sh['protect']['hash']) ? $sh['protect']['hash'] : '';
            $out['protect'] = ['on' => true, 'open' => $open, 'hash' => $hash];
        }
        // 🔗 plage tenue à jour (lib/sheet_link.php, assets/js/heritage-tableur-base.js) : la source, ses colonnes et la clé de chaque ligne
        if (is_array($sh['link'] ?? null)) { $lj = json_encode($sh['link'], JSON_UNESCAPED_UNICODE); if ($lj !== false && strlen($lj) < 800000) { $out['link'] = $sh['link']; } }
        $sheets[] = $out; $rows += $maxR; $names[] = $name;
    }
    $styles = is_array($data['styles'] ?? null) && array_is_list($data['styles']) ? array_slice($data['styles'], 0, 5000) : [new stdClass()];
    $clean = ['v' => 1, 'active' => max(0, min(count($sheets) - 1, (int) ($data['active'] ?? 0))), 'styles' => $styles, 'names' => is_array($data['names'] ?? null) ? (object) array_slice($data['names'], 0, 300, true) : new stdClass(), 'sheets' => $sheets];
    $grid = [];
    for ($r = 0; $r < 3; $r++) { $line = []; for ($c = 0; $c < 3; $c++) { $line[] = $preview[$r][$c] ?? ''; } $grid[] = $line; }
    return [$clean, ['sheets' => count($sheets), 'rows' => $rows, 'cells' => $cells, 'names' => array_slice($names, 0, 12), 'preview' => $grid]];
}

function workbooks_list(PDO $pdo, string $kind = 'book'): array
{
    workbook_ready($pdo);
    $s = $pdo->prepare('SELECT id, name, kind, info_json, created_at, updated_at FROM workbooks WHERE kind=? ORDER BY updated_at DESC, id DESC');
    $s->execute([$kind === 'template' ? 'template' : 'book']);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'kind' => (string) $r['kind'], 'created_at' => $r['created_at'], 'updated_at' => $r['updated_at'],
        'info' => json_decode((string) $r['info_json'], true) ?: new stdClass()], $s->fetchAll());
}

function workbook_get(PDO $pdo, int $id): array
{
    workbook_ready($pdo);
    $s = $pdo->prepare('SELECT * FROM workbooks WHERE id=?'); $s->execute([$id]); $r = $s->fetch();
    if (!$r) { throw new RuntimeException('Classeur introuvable.'); }
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'kind' => (string) $r['kind'], 'data' => json_decode((string) $r['data_json'], true) ?: new stdClass(), 'updated_at' => $r['updated_at'], 'created_at' => $r['created_at'], 'rev' => content_rev((string) $r['data_json'])];
}

function save_workbook(PDO $pdo, array $data): array
{
    workbook_ready($pdo);
    $id = safe_int($data['id'] ?? 0);
    $name = mb_substr(safe_text($data['name'] ?? ''), 0, 200) ?: 'Mon classeur';
    $kind = ($data['kind'] ?? '') === 'template' ? 'template' : 'book';
    [$clean, $info] = workbook_check($data['data'] ?? null);
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    if ($json === false || strlen($json) > WORKBOOK_MAX) { throw new RuntimeException('Classeur trop lourd (plus de 40 Mo) : partage-le en plusieurs classeurs.'); }
    $infoJson = json_encode($info, JSON_UNESCAPED_UNICODE) ?: '{}';
    if ($id > 0) {
        // deux onglets sur le même classeur : on n'écrase pas sans le dire ce que l'autre a enregistré entre-temps (409, « Recharger / Garder ma version »)
        $kept = vl_avant($pdo, 'workbooks', (int) $id, is_string($data['base_rev'] ?? null) ? $data['base_rev'] : '', !empty($data['force']));
        if (isset($data['base_rev']) && is_string($data['base_rev']) && $data['base_rev'] !== '' && empty($data['force'])) {
            $c = $pdo->prepare('SELECT data_json FROM workbooks WHERE id=?'); $c->execute([$id]); $now = $c->fetchColumn();
            if ($now !== false && content_rev((string) $now) !== $data['base_rev'] && (string) $now !== $json) {
                throw new LcndaConflict('Ce classeur a été modifié dans une autre fenêtre depuis que tu l’as ouvert.');
            }
        }
        $s = $pdo->prepare('UPDATE workbooks SET name=?, kind=?, data_json=?, info_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $kind, $json, $infoJson, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Classeur introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO workbooks(name, kind, data_json, info_json) VALUES(?,?,?,?)')->execute([$name, $kind, $json, $infoJson]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'meta', 0, 'update', ($kind === 'template' ? 'Modèle de classeur enregistré : ' : 'Classeur enregistré : ') . $name);
    $u = $pdo->prepare('SELECT updated_at FROM workbooks WHERE id=?'); $u->execute([$id]);
    return ['id' => $id, 'updated_at' => $u->fetchColumn(), 'rev' => content_rev($json), 'kept' => $kept ?? ''];
}

function rename_workbook(PDO $pdo, array $data): array
{
    workbook_ready($pdo);
    $id = safe_int($data['id'] ?? 0); $name = mb_substr(safe_text($data['name'] ?? ''), 0, 200);
    if ($id <= 0 || $name === '') { throw new RuntimeException('Nom manquant.'); }
    $s = $pdo->prepare('UPDATE workbooks SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $id]);
    if (!$s->rowCount()) { throw new RuntimeException('Classeur introuvable.'); }
    return ['id' => $id];
}

/** supprime et rend le classeur entier (l'écran peut le remettre avec « ↶ Annuler ») */
function delete_workbook(PDO $pdo, array $data): array
{
    workbook_ready($pdo);
    $id = safe_int($data['id'] ?? 0);
    $old = workbook_get($pdo, $id);
    $undo = project_undo_keep($pdo, 'workbooks', $id, [['workbook_versions', 'workbook_id', $id]]); // ↶ Annuler (restore_project) : le classeur et ses 🕘 versions (parties avec lui, ON DELETE CASCADE)
    $pdo->prepare('DELETE FROM workbooks WHERE id=?')->execute([$id]);
    log_change($pdo, 'meta', 0, 'delete', 'Classeur supprimé : ' . $old['name']);
    return ['id' => $id, 'workbook' => $old, 'undo' => $undo];
}

function duplicate_workbook(PDO $pdo, array $data): array
{
    workbook_ready($pdo);
    $old = workbook_get($pdo, safe_int($data['id'] ?? 0));
    $name = mb_substr(safe_text($data['name'] ?? '') ?: ($old['name'] . ' (copie)'), 0, 200);
    $kind = in_array($data['kind'] ?? '', ['book', 'template'], true) ? $data['kind'] : $old['kind'];
    return save_workbook($pdo, ['name' => $name, 'kind' => $kind, 'data' => $old['data']]);
}

/* ═════════ 🕘 Versions d'un classeur (assets/js/heritage-tableur-v1a.js, comme celles du traitement de texte) ═════════ */
const WORKBOOK_VERSIONS_MAX = 40; // versions automatiques gardées par classeur (les versions nommées restent)

function workbook_versions_ready(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    workbook_ready($pdo);
    $pdo->exec("CREATE TABLE IF NOT EXISTS workbook_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, workbook_id INTEGER NOT NULL, label TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', cells INTEGER NOT NULL DEFAULT 0, auto INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workbook_id) REFERENCES workbooks(id) ON DELETE CASCADE)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_workbook_versions_wb ON workbook_versions(workbook_id, id)');
    $done = true;
}

function workbook_versions(PDO $pdo, int $wbId): array
{
    if (!db_table_exists($pdo, 'workbook_versions')) { return []; } // 🔒 une lecture ne crée rien (la table naît au premier « garder une version »)
    workbook_versions_ready($pdo);
    $s = $pdo->prepare('SELECT id, label, cells, auto, created_at FROM workbook_versions WHERE workbook_id=? ORDER BY id DESC'); $s->execute([$wbId]);
    return array_map(static fn($r) => ['id' => (int) $r['id'], 'label' => (string) $r['label'], 'cells' => (int) $r['cells'], 'auto' => (int) $r['auto'], 'created_at' => $r['created_at']], $s->fetchAll());
}

function workbook_version(PDO $pdo, int $id): array
{
    if (!db_table_exists($pdo, 'workbook_versions')) { throw new RuntimeException('Version introuvable.'); } // 🔒 une lecture ne crée rien
    workbook_versions_ready($pdo);
    $s = $pdo->prepare('SELECT * FROM workbook_versions WHERE id=?'); $s->execute([$id]); $r = $s->fetch();
    if (!$r) { throw new RuntimeException('Version introuvable.'); }
    return ['id' => (int) $r['id'], 'workbook_id' => (int) $r['workbook_id'], 'label' => (string) $r['label'], 'cells' => (int) $r['cells'], 'auto' => (int) $r['auto'], 'created_at' => $r['created_at'], 'data' => json_decode((string) $r['data_json'], true) ?: new stdClass()];
}

function save_workbook_version(PDO $pdo, array $data): array
{
    workbook_versions_ready($pdo);
    $wbId = safe_int($data['workbook_id'] ?? 0);
    $e = $pdo->prepare('SELECT count(*) FROM workbooks WHERE id=?'); $e->execute([$wbId]);
    if (!(int) $e->fetchColumn()) { throw new RuntimeException('Classeur introuvable : enregistre-le d’abord.'); }
    [$clean, $info] = workbook_check($data['data'] ?? null);
    $json = json_encode($clean, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
    if ($json === false || strlen($json) > WORKBOOK_MAX) { throw new LcndaBadInput('Version trop lourde.'); }
    $label = mb_substr(safe_text($data['label'] ?? ''), 0, 120) ?: (empty($data['auto']) ? 'Version du ' . date_ici('d/m/Y à H:i') : 'Enregistrement automatique');
    $keepId = safe_int($data['restore_id'] ?? 0); $at = (string) ($data['created_at'] ?? '');
    $at = preg_match('/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/', $at) ? str_replace('T', ' ', $at) : null;
    if ($keepId > 0) { $u = $pdo->prepare('SELECT 1 FROM workbook_versions WHERE id=?'); $u->execute([$keepId]); if ($u->fetchColumn()) { $keepId = 0; } }
    // ↶ une version remise reprend son numéro, jamais un numéro au-delà de ceux déjà donnés (sinon AUTOINCREMENT pourrait être bloqué au plafond)
    if ($keepId > 0) { $q = $pdo->query("SELECT seq FROM sqlite_sequence WHERE name='workbook_versions'"); if ($keepId > (int) ($q ? $q->fetchColumn() : 0)) { $keepId = 0; } }
    $pdo->prepare('INSERT INTO workbook_versions(id, workbook_id, label, data_json, cells, auto, created_at) VALUES(?,?,?,?,?,?,COALESCE(?,CURRENT_TIMESTAMP))')
        ->execute([$keepId > 0 ? $keepId : null, $wbId, $label, $json, (int) $info['cells'], empty($data['auto']) ? 0 : 1, $keepId > 0 ? $at : null]);
    $vid = (int) $pdo->lastInsertId();
    $pdo->prepare('DELETE FROM workbook_versions WHERE workbook_id=? AND auto=1 AND id NOT IN (SELECT id FROM workbook_versions WHERE workbook_id=? ORDER BY id DESC LIMIT ' . WORKBOOK_VERSIONS_MAX . ')')->execute([$wbId, $wbId]);
    return ['id' => $vid, 'label' => $label];
}

function delete_workbook_version(PDO $pdo, array $data): array
{
    $old = workbook_version($pdo, safe_int($data['id'] ?? 0));
    $pdo->prepare('DELETE FROM workbook_versions WHERE id=?')->execute([$old['id']]);
    return ['id' => $old['id'], 'version' => $old];
}

function restore_workbook_version(PDO $pdo, array $data): array
{
    $v = is_array($data['version'] ?? null) ? $data['version'] : [];
    return save_workbook_version($pdo, ['workbook_id' => $v['workbook_id'] ?? 0, 'label' => $v['label'] ?? '', 'data' => $v['data'] ?? null, 'auto' => !empty($v['auto']), 'restore_id' => $v['id'] ?? 0, 'created_at' => $v['created_at'] ?? null]);
}

function rename_workbook_version(PDO $pdo, array $data): array
{
    $old = workbook_version($pdo, safe_int($data['id'] ?? 0));
    $label = mb_substr(trim(safe_text($data['label'] ?? '')), 0, 120);
    if ($label === '') { throw new LcndaBadInput('Donne un nom à la version.'); }
    $pdo->prepare('UPDATE workbook_versions SET label=?, auto=0 WHERE id=?')->execute([$label, $old['id']]);
    return ['id' => $old['id'], 'label' => $label, 'before' => $old['label']];
}

/** 🗺 Carte d'une colonne : les lieux écrits dans les cellules → coordonnées, sans réseau (heritage_geocode : la base, puis les villes livrées) */
function workbook_geocode(PDO $pdo, string $names): array
{
    $out = []; $seen = [];
    foreach (array_slice(preg_split('/\R/u', $names) ?: [], 0, 300) as $n) {
        $n = mb_substr(trim($n), 0, 200);
        if ($n === '' || isset($seen[$n])) { continue; }
        $seen[$n] = true;
        $g = function_exists('heritage_geocode') ? heritage_geocode($pdo, $n) : null;
        $out[] = ['name' => $n, 'lat' => $g['lat'] ?? null, 'lon' => $g['lon'] ?? null, 'label' => $g['label'] ?? ''];
    }
    return $out;
}
