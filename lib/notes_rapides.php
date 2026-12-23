<?php
declare(strict_types=1);

/**
 * 📝 Notes rapides (assets/js/app-notes-rapides.js) : un bloc-notes flottant, au-dessus de n'importe quel écran.
 *  - chaque note retient l'endroit où elle a été écrite (onglet, personne, enquête ou fiche, l'adresse de l'écran) ;
 *  - des dossiers simples (« À trier » = dossier 0, toujours là), une note épinglée reste en haut ;
 *  - supprimer = mise de côté (deleted_at), « ↶ Annuler » la remet (qnote_restore) ; les notes mises de côté depuis
 *    plus de 30 jours sont effacées pour de bon à la lecture suivante.
 * Tables créées à la demande (qnote_ensure), pas de migration numérotée.
 * Mode consultation et appareil invité du réseau : aucune lecture ni écriture (le bouton n'est pas montré).
 * Actions : GET qnote_list ; POST qnote_save, qnote_delete, qnote_restore, qnote_pin, qnote_move,
 *           qnote_folder_save, qnote_folder_delete, qnote_folder_restore.
 */

const QNOTE_MAX_BODY = 20000;

function qnote_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    if (db_read_request_shadow($pdo, ['quick_notes', 'quick_note_folders'], __FUNCTION__)) { return; } // 🔒 une lecture (GET) ne crée rien : tables temporaires vides
    $pdo->exec("CREATE TABLE IF NOT EXISTS quick_notes (id INTEGER PRIMARY KEY AUTOINCREMENT, body TEXT NOT NULL DEFAULT '',
        folder_id INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0,
        ctx_module TEXT NOT NULL DEFAULT '', ctx_tab TEXT NOT NULL DEFAULT '', ctx_title TEXT NOT NULL DEFAULT '', ctx_hash TEXT NOT NULL DEFAULT '',
        ctx_person_id INTEGER NOT NULL DEFAULT 0, ctx_investigation_id INTEGER NOT NULL DEFAULT 0, ctx_fiche_id INTEGER NOT NULL DEFAULT 0,
        deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_quick_notes_folder ON quick_notes(folder_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS quick_note_folders (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0, deleted_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $done = true;
}

function qnote_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) {
        json_response(['error' => 'Mode consultation : les notes rapides ne sont pas ouvertes.', 'kiosk' => true], 423);
    }
    qnote_ensure($pdo);
    try {
        if (!$isWrite) {
            json_response(match ($action) { 'qnote_list' => qnote_list($pdo), default => ['error' => 'Action inconnue'] });
        }
        json_response(match ($action) {
            'qnote_save' => qnote_save($pdo, $data),
            'qnote_delete' => qnote_set_deleted($pdo, safe_int($data['id'] ?? 0), true),
            'qnote_restore' => qnote_set_deleted($pdo, safe_int($data['id'] ?? 0), false),
            'qnote_pin' => qnote_pin($pdo, safe_int($data['id'] ?? 0), !empty($data['pinned'])),
            'qnote_move' => qnote_move($pdo, safe_int($data['id'] ?? 0), safe_int($data['folder_id'] ?? 0)),
            'qnote_folder_save' => qnote_folder_save($pdo, $data),
            'qnote_folder_delete' => qnote_folder_delete($pdo, safe_int($data['id'] ?? 0)),
            'qnote_folder_restore' => qnote_folder_restore($pdo, safe_int($data['id'] ?? 0), is_array($data['notes'] ?? null) ? $data['notes'] : []),
            default => ['error' => 'Action inconnue'],
        });
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    }
}

/** le nom d'une personne pour la ligne « Écrite dans » (jamais son numéro) */
function qnote_person_names(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $out = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        $st = $pdo->prepare('SELECT id, first_name, last_name FROM persons WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')');
        $st->execute($chunk);
        foreach ($st as $r) {
            $nm = trim(trim((string) $r['first_name']) . ' ' . trim((string) $r['last_name']));
            $out[(int) $r['id']] = $nm !== '' ? $nm : 'Personne sans nom';
        }
    }
    return $out;
}

function qnote_row(array $r, array $names = []): array
{
    $pid = (int) $r['ctx_person_id'];
    return ['id' => (int) $r['id'], 'body' => (string) $r['body'], 'folder_id' => (int) $r['folder_id'], 'pinned' => (int) $r['pinned'] === 1,
        'ctx' => ['module' => (string) $r['ctx_module'], 'tab' => (string) $r['ctx_tab'], 'title' => (string) $r['ctx_title'], 'hash' => (string) $r['ctx_hash'],
            'person_id' => $pid, 'person_name' => $pid ? ($names[$pid] ?? '') : '', 'investigation_id' => (int) $r['ctx_investigation_id'], 'fiche_id' => (int) $r['ctx_fiche_id']],
        'created_at' => (string) $r['created_at'], 'updated_at' => (string) $r['updated_at']];
}

function qnote_list(PDO $pdo): array
{
    $pdo->exec("DELETE FROM quick_notes WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')");
    $pdo->exec("DELETE FROM quick_note_folders WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-30 days')");
    $rows = $pdo->query('SELECT * FROM quick_notes WHERE deleted_at IS NULL ORDER BY updated_at DESC, id DESC')->fetchAll(PDO::FETCH_ASSOC);
    $names = qnote_person_names($pdo, array_column($rows, 'ctx_person_id'));
    $folders = $pdo->query('SELECT id, name, position FROM quick_note_folders WHERE deleted_at IS NULL ORDER BY position, name COLLATE NOCASE, id')->fetchAll(PDO::FETCH_ASSOC);
    $live = array_flip(array_map(static fn($f) => (int) $f['id'], $folders));
    return [
        'notes' => array_map(static function ($r) use ($names, $live) { $n = qnote_row($r, $names); if ($n['folder_id'] && !isset($live[$n['folder_id']])) { $n['folder_id'] = 0; } return $n; }, $rows),
        'folders' => array_map(static fn($f) => ['id' => (int) $f['id'], 'name' => (string) $f['name'], 'position' => (int) $f['position']], $folders),
    ];
}

function qnote_get(PDO $pdo, int $id): array
{
    $st = $pdo->prepare('SELECT * FROM quick_notes WHERE id=?');
    $st->execute([$id]);
    $r = $st->fetch(PDO::FETCH_ASSOC);
    if (!$r) { throw new LcndaBadInput('Cette note n’existe plus.'); }
    $pid = (int) $r['ctx_person_id'];
    return qnote_row($r, $pid ? qnote_person_names($pdo, [$pid]) : []);
}

function qnote_folder_exists(PDO $pdo, int $id): bool
{
    if ($id === 0) { return true; }
    $st = $pdo->prepare('SELECT 1 FROM quick_note_folders WHERE id=? AND deleted_at IS NULL');
    $st->execute([$id]);
    return (bool) $st->fetchColumn();
}

function qnote_save(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $body = scalar_text($data['body'] ?? '', 'body');
    $body = rtrim(str_replace("\r\n", "\n", $body));
    if (mb_strlen($body) > QNOTE_MAX_BODY) { $body = mb_substr($body, 0, QNOTE_MAX_BODY); }
    if ($id) {
        $st = $pdo->prepare("UPDATE quick_notes SET body=?, updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=? AND deleted_at IS NULL");
        $st->execute([$body, $id]);
        if (!$st->rowCount()) { throw new LcndaBadInput('Cette note n’existe plus.'); }
        return ['ok' => true, 'note' => qnote_get($pdo, $id)];
    }
    $ctx = is_array($data['ctx'] ?? null) ? $data['ctx'] : [];
    $cut = static fn($v, int $n) => mb_substr(safe_text(is_scalar($v) ? $v : ''), 0, $n);
    $folder = safe_int($data['folder_id'] ?? 0);
    if (!qnote_folder_exists($pdo, $folder)) { $folder = 0; }
    $hash = $cut($ctx['hash'] ?? '', 300);
    if ($hash !== '' && !preg_match('/^#[^\s<>"]*$/u', $hash)) { $hash = ''; }
    $pdo->prepare("INSERT INTO quick_notes(body, folder_id, pinned, ctx_module, ctx_tab, ctx_title, ctx_hash, ctx_person_id, ctx_investigation_id, ctx_fiche_id, created_at, updated_at)
        VALUES(?,?,0,?,?,?,?,?,?,?,strftime('%Y-%m-%d %H:%M:%f','now'),strftime('%Y-%m-%d %H:%M:%f','now'))")
        ->execute([$body, $folder, preg_replace('/[^a-z0-9_-]/i', '', $cut($ctx['module'] ?? '', 40)), $cut($ctx['tab'] ?? '', 80), $cut($ctx['title'] ?? '', 160), $hash,
            max(0, safe_int($ctx['person_id'] ?? 0)), max(0, safe_int($ctx['investigation_id'] ?? 0)), max(0, safe_int($ctx['fiche_id'] ?? 0))]);
    return ['ok' => true, 'note' => qnote_get($pdo, (int) $pdo->lastInsertId())];
}

function qnote_set_deleted(PDO $pdo, int $id, bool $deleted): array
{
    if (!$id) { throw new LcndaBadInput('Quelle note ?'); }
    $pdo->prepare($deleted ? "UPDATE quick_notes SET deleted_at=datetime('now') WHERE id=?" : 'UPDATE quick_notes SET deleted_at=NULL WHERE id=?')->execute([$id]);
    return ['ok' => true, 'note' => qnote_get($pdo, $id)];
}

function qnote_pin(PDO $pdo, int $id, bool $pinned): array
{
    $pdo->prepare('UPDATE quick_notes SET pinned=? WHERE id=? AND deleted_at IS NULL')->execute([$pinned ? 1 : 0, $id]);
    return ['ok' => true, 'note' => qnote_get($pdo, $id)];
}

function qnote_move(PDO $pdo, int $id, int $folder): array
{
    if (!qnote_folder_exists($pdo, $folder)) { throw new LcndaBadInput('Ce dossier n’existe plus.'); }
    $pdo->prepare('UPDATE quick_notes SET folder_id=? WHERE id=? AND deleted_at IS NULL')->execute([$folder, $id]);
    return ['ok' => true, 'note' => qnote_get($pdo, $id)];
}

function qnote_folder_save(PDO $pdo, array $data): array
{
    $id = safe_int($data['id'] ?? 0);
    $name = mb_substr(safe_text($data['name'] ?? ''), 0, 60);
    if ($name === '') { throw new LcndaBadInput('Donne un nom au dossier.'); }
    if ($id) {
        $pdo->prepare('UPDATE quick_note_folders SET name=? WHERE id=? AND deleted_at IS NULL')->execute([$name, $id]);
    } else {
        $pos = (int) $pdo->query('SELECT COALESCE(MAX(position),0)+1 FROM quick_note_folders')->fetchColumn();
        $pdo->prepare('INSERT INTO quick_note_folders(name, position) VALUES(?,?)')->execute([$name, $pos]);
        $id = (int) $pdo->lastInsertId();
    }
    return ['ok' => true, 'folder' => ['id' => $id, 'name' => $name]];
}

/** un dossier supprimé : ses notes reviennent dans « À trier » (rien n'est perdu) ; « ↶ Annuler » les y remet */
function qnote_folder_delete(PDO $pdo, int $id): array
{
    if (!$id) { throw new LcndaBadInput('« À trier » ne se supprime pas.'); }
    $st = $pdo->prepare('SELECT id FROM quick_notes WHERE folder_id=? AND deleted_at IS NULL');
    $st->execute([$id]);
    $moved = array_map('intval', $st->fetchAll(PDO::FETCH_COLUMN));
    $pdo->prepare('UPDATE quick_notes SET folder_id=0 WHERE folder_id=?')->execute([$id]);
    $pdo->prepare("UPDATE quick_note_folders SET deleted_at=datetime('now') WHERE id=?")->execute([$id]);
    return ['ok' => true, 'moved' => $moved];
}

function qnote_folder_restore(PDO $pdo, int $id, array $notes): array
{
    if (!$id) { throw new LcndaBadInput('Quel dossier ?'); }
    $pdo->prepare('UPDATE quick_note_folders SET deleted_at=NULL WHERE id=?')->execute([$id]);
    $ids = array_values(array_filter(array_map('intval', $notes)));
    foreach (array_chunk($ids, 400) as $chunk) {
        $pdo->prepare('UPDATE quick_notes SET folder_id=? WHERE folder_id=0 AND id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')')->execute([$id, ...$chunk]);
    }
    return ['ok' => true];
}
