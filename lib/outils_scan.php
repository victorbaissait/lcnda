<?php
declare(strict_types=1);

/**
 * 📠 Scanner de documents, 🔦 Révélateur d'acte, 📏 Mesurer sur une image (assets/js/heritage-outils-scan.js) : les projets
 * enregistrés de ces trois outils (Listes → 🛠️ Outils de modification). Un projet = ses réglages en JSON (les médias de départ
 * par leur numéro, les coins, les réglages, les mesures) et une vignette ; les images restent dans les Médias (l'original est
 * toujours gardé : les résultats sont des copies ou des versions, lib/studio.php et lib/lots.php).
 * Table créée à la première utilisation (sans migration numérotée).
 *   GET  api.php?action=scan_tool_projects&kind=scan|reveal|measure   → {items: [{id, kind, name, thumb, updated_at, info}]}
 *   GET  api.php?action=scan_tool_project&id=                          → {project: {id, kind, name, doc, updated_at}}
 *   POST api.php?action=scan_tool_write {op: save|rename|delete, …}    → {id} (delete : {id, undo} pour « ↶ Annuler »)
 */

const SCAN_TOOL_KINDS = ['scan', 'reveal', 'measure'];
const SCAN_TOOL_ACTIONS = ['scan_tool_projects', 'scan_tool_project', 'scan_tool_write'];
const SCAN_TOOL_DOC_MAX = 2000000; // octets de JSON (aucune image dedans)

function scan_tool_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS scan_tool_projects (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT 'scan', name TEXT NOT NULL DEFAULT '',
        doc_json TEXT NOT NULL DEFAULT '{}', thumb TEXT NOT NULL DEFAULT '', info TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_scan_tool_projects_kind ON scan_tool_projects(kind, updated_at)');
    $done = true;
}

function scan_tool_kind(mixed $k): string
{
    $k = is_string($k) ? $k : '';
    if (!in_array($k, SCAN_TOOL_KINDS, true)) { throw new LcndaBadInput('Outil inconnu.'); }
    return $k;
}

function scan_tool_list(PDO $pdo, string $kind): array
{
    if (!db_table_exists($pdo, 'scan_tool_projects')) { return ['items' => []]; } // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $s = $pdo->prepare('SELECT id, kind, name, thumb, info, updated_at FROM scan_tool_projects WHERE kind=? ORDER BY updated_at DESC, id DESC');
    $s->execute([$kind]);
    return ['items' => array_map(static fn($r) => ['id' => (int) $r['id'], 'kind' => $r['kind'], 'name' => $r['name'], 'thumb' => $r['thumb'], 'info' => $r['info'], 'updated_at' => $r['updated_at']], $s->fetchAll(PDO::FETCH_ASSOC))];
}

function scan_tool_get(PDO $pdo, int $id): array
{
    if (!db_table_exists($pdo, 'scan_tool_projects')) { throw new RuntimeException('Projet introuvable.'); } // 🔒 une lecture ne crée rien : sans la table, rien à montrer
    $s = $pdo->prepare('SELECT * FROM scan_tool_projects WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new RuntimeException('Projet introuvable.'); }
    return ['project' => ['rev' => vl_rev($pdo, 'scan_tool_projects', $id), 'id' => (int) $r['id'], 'kind' => $r['kind'], 'name' => $r['name'], 'doc' => json_decode((string) $r['doc_json'], true) ?: new stdClass(), 'updated_at' => $r['updated_at']]];
}

function scan_tool_save(PDO $pdo, array $d): array
{
    scan_tool_ensure($pdo);
    $id = safe_int($d['id'] ?? 0);
    $kind = scan_tool_kind($d['kind'] ?? '');
    $name = mb_substr(safe_text($d['name'] ?? ''), 0, 160) ?: ['scan' => 'Scan', 'reveal' => 'Acte révélé', 'measure' => 'Mesures'][$kind];
    $json = json_encode(is_array($d['doc'] ?? null) ? $d['doc'] : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > SCAN_TOOL_DOC_MAX) { throw new LcndaBadInput('Projet trop lourd.'); }
    $thumb = (string) ($d['thumb'] ?? '');
    if (strlen($thumb) > 300000 || !preg_match('#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$#', $thumb)) { $thumb = ''; }
    $info = mb_substr(safe_text($d['info'] ?? ''), 0, 300);
    $kept = vl_check($pdo, 'scan_tool_projects', $id, $d);
    if ($id > 0) {
        $s = $pdo->prepare('UPDATE scan_tool_projects SET name=?, doc_json=?, thumb=?, info=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND kind=?');
        $s->execute([$name, $json, $thumb, $info, $id, $kind]);
        if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO scan_tool_projects(kind, name, doc_json, thumb, info) VALUES(?,?,?,?,?)')->execute([$kind, $name, $json, $thumb, $info]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'meta', 0, 'update', 'Projet enregistré : ' . $name);
    return ['id' => $id, 'rev' => vl_rev($pdo, 'scan_tool_projects', $id), 'kept' => $kept, 'rev_avant' => $GLOBALS['vl_avant'] ?? ''];
}

function scan_tool_rename(PDO $pdo, array $d): array
{
    scan_tool_ensure($pdo);
    $id = safe_int($d['id'] ?? 0); $name = mb_substr(safe_text($d['name'] ?? ''), 0, 160);
    if ($id <= 0 || $name === '') { throw new LcndaBadInput('Nom manquant.'); }
    $avant = vl_rev($pdo, 'scan_tool_projects', $id);
    $s = $pdo->prepare('UPDATE scan_tool_projects SET name=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $id]);
    if (!$s->rowCount()) { throw new RuntimeException('Projet introuvable.'); }
    return ['id' => $id, 'rev_avant' => $avant, 'rev' => vl_rev($pdo, 'scan_tool_projects', $id)];
}

function scan_tool_delete(PDO $pdo, array $d): array
{
    scan_tool_ensure($pdo);
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare('SELECT name FROM scan_tool_projects WHERE id=?'); $s->execute([$id]); $name = $s->fetchColumn();
    if ($name === false) { throw new RuntimeException('Projet introuvable.'); }
    $undo = function_exists('project_undo_keep') ? project_undo_keep($pdo, 'scan_tool_projects', $id) : ''; // ↶ Annuler (restore_project)
    $pdo->prepare('DELETE FROM scan_tool_projects WHERE id=?')->execute([$id]);
    log_change($pdo, 'meta', 0, 'delete', 'Projet supprimé : ' . $name);
    return ['id' => $id, 'undo' => $undo];
}

function scan_tool_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite) {
            if ($action === 'scan_tool_projects') { json_response(scan_tool_list($pdo, scan_tool_kind($_GET['kind'] ?? ''))); }
            if ($action === 'scan_tool_project') { json_response(scan_tool_get($pdo, safe_int($_GET['id'] ?? 0))); }
        }
        if ($isWrite && $action === 'scan_tool_write') {
            $op = scalar_text($payload['op'] ?? '', 'op');
            $pdo->beginTransaction();
            try {
                $out = match ($op) {
                    'save' => scan_tool_save($pdo, $payload),
                    'rename' => scan_tool_rename($pdo, $payload),
                    'delete' => scan_tool_delete($pdo, $payload),
                    default => throw new LcndaBadInput('Opération inconnue.'),
                };
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) { $pdo->rollBack(); }
                throw $e;
            }
            json_response(['ok' => true] + $out);
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], str_contains($e->getMessage(), 'introuvable') ? 404 : 422);
    }
}
