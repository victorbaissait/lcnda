<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * ✨ Trésors ↔ 📋 Listes (lot 32, maquette docs/design/tresors-plus-12-listes.html) — ce que le serveur fait en plus pour qu'un
 * trésor et sa liste montrent les MÊMES données (la table de la liste est la seule source ; le trésor la lit et l'écrit) :
 *
 *   GET  api.php?action=tresor_listes&op=notes            → {rows: [{id, person_id, person, title, body, result, next_step, created_at, updated_at}]}
 *        les pages du 📒 carnet du généalogiste = les lignes de la table research_journal (Journal des recherches) ;
 *        en consultation : sans les fiches vivantes ni confidentielles (tresor_hidden_people)
 *   POST api.php?action=tresor_listes_write
 *        {op: note_save, row: {id?, person_id?, title, body, result, next_step}, expect?}  → {id, row} | {conflict: true, other: row}
 *            « sans fiche » permis (choix conseillé de la maquette) : la colonne person_id devient facultative la première fois
 *            qu'une page sans fiche est écrite (table refaite une fois, dans un POST, jamais pendant une lecture)
 *        {op: row_delete, src: notes|papers|stops|visit_items, id}  → {ok, undo}   (↶ Annuler : {op: restore, undo})
 *        {op: mem_adopt, ids: [..]}   → {pairs: [[id_tresor, 'm12'], …]}  « 📋 Mettre dans la liste ? » : un remède, une phrase culte ou
 *            une valeur gardés dans tresor_items passent dans la Mémoire familiale (nouvelles sortes) ; l'ancien n'est pas effacé
 *            (marqué « déplacé », retiré seulement 30 jours plus tard) ; {op: mem_unadopt, pairs} défait (↶ Annuler)
 * Consultation (et invités du réseau local) : aucune écriture. Requêtes préparées, textes bornés.
 */

require_once __DIR__ . '/tresors.php';

const TL_SRC = [
    'notes' => [['research_journal', 'id']],
    'papers' => [['family_papers', 'id'], ['media_links', "entity_type='family_paper' AND entity_id"], ['label_links', "entity_type='family_paper' AND entity_id"]],
    'stops' => [['field_trip_stops', 'id']],
    'visit_items' => [['archive_visit_items', 'id']],
];
const TL_MEM_KINDS = ['remedy', 'quote', 'value'];

function tl_text(mixed $v, int $max): string { return mb_substr(trim(is_scalar($v) ? (string) $v : ''), 0, $max); }

/** 📒 « sans fiche » : person_id devient facultatif (une fois ; seulement depuis une écriture) */
function tl_journal_nullable(PDO $pdo): void
{
    $st = $pdo->query("SELECT \"notnull\" FROM pragma_table_info('research_journal') WHERE name='person_id'"); $nn = (int) $st->fetchColumn(); $st->closeCursor();
    if ($nn !== 1) { return; }
    $st = $pdo->query("SELECT sql FROM sqlite_master WHERE type='table' AND name='research_journal'"); $sql = (string) $st->fetchColumn(); $st->closeCursor();
    $new = preg_replace('/person_id\s+INTEGER\s+NOT\s+NULL/i', 'person_id INTEGER', $sql, 1);
    $new = preg_replace('/CREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?"?research_journal"?/i', 'CREATE TABLE research_journal_tl32', (string) $new, 1);
    if (!is_string($new) || !str_contains($new, 'research_journal_tl32')) { throw new LcndaBadInput('Le journal des recherches ne peut pas accepter de page sans fiche.'); }
    $cols = array_map(static fn($c) => '"' . str_replace('"', '', (string) $c) . '"', $pdo->query("SELECT name FROM pragma_table_info('research_journal')")->fetchAll(PDO::FETCH_COLUMN));
    $pdo->beginTransaction();
    try {
        $pdo->exec('DROP TABLE IF EXISTS research_journal_tl32');
        $pdo->exec($new);
        $pdo->exec('INSERT INTO research_journal_tl32(' . implode(',', $cols) . ') SELECT ' . implode(',', $cols) . ' FROM research_journal');
        $pdo->exec('DROP TABLE research_journal');
        $pdo->exec('ALTER TABLE research_journal_tl32 RENAME TO research_journal');
        $pdo->exec('CREATE INDEX IF NOT EXISTS idx_research_journal_person ON research_journal(person_id,updated_at)');
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
}

function tl_note_row(PDO $pdo, int $id): ?array
{
    $st = $pdo->prepare("SELECT rj.id, rj.person_id, rj.title, COALESCE(rj.body,'') AS body, COALESCE(rj.result,'') AS result, COALESCE(rj.next_step,'') AS next_step, rj.created_at, rj.updated_at,
        trim(COALESCE(p.first_name,'')||' '||COALESCE(p.last_name,'')) AS person FROM research_journal rj LEFT JOIN persons p ON p.id=rj.person_id WHERE rj.id=?");
    $st->execute([$id]); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if (!$r) { return null; }
    $r['id'] = (int) $r['id']; $r['person_id'] = $r['person_id'] !== null ? (int) $r['person_id'] : null;
    return $r;
}

/** les pages du carnet = les lignes du journal ; consultation : ni vivants ni fiches confidentielles */
function tl_notes(PDO $pdo): array
{
    if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='research_journal'")->fetchColumn()) { return []; }
    $hid = tresor_hidden_people($pdo);
    $st = $pdo->query("SELECT rj.id, rj.person_id, rj.title, COALESCE(rj.body,'') AS body, COALESCE(rj.result,'') AS result, COALESCE(rj.next_step,'') AS next_step, rj.created_at, rj.updated_at,
        trim(COALESCE(p.first_name,'')||' '||COALESCE(p.last_name,'')) AS person FROM research_journal rj LEFT JOIN persons p ON p.id=rj.person_id ORDER BY rj.updated_at DESC, rj.id DESC LIMIT 3000");
    $out = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $pid = $r['person_id'] !== null ? (int) $r['person_id'] : null;
        if ($pid && isset($hid[$pid])) { continue; }
        $r['id'] = (int) $r['id']; $r['person_id'] = $pid; $out[] = $r;
    }
    return $out;
}

function tl_note_save(PDO $pdo, array $p): array
{
    $row = is_array($p['row'] ?? null) ? $p['row'] : [];
    $id = safe_int($row['id'] ?? 0);
    $title = tl_text($row['title'] ?? '', 300); if ($title === '') { throw new LcndaBadInput('Donne un titre à la page (ex. « Registres de Naves 1840-1850 »).'); }
    $pid = safe_int($row['person_id'] ?? 0);
    if ($pid > 0) { $ok = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $ok->execute([$pid]); if (!$ok->fetchColumn()) { $pid = 0; } $ok->closeCursor(); }
    $vals = [$pid ?: null, $title, tl_text($row['body'] ?? '', 20000), tl_text($row['result'] ?? '', 4000), tl_text($row['next_step'] ?? '', 4000)];
    if ($id) {
        $old = tl_note_row($pdo, $id); if (!$old) { throw new LcndaBadInput('Page introuvable : elle a peut-être été effacée ailleurs.'); }
        $expect = (string) ($p['expect'] ?? '');
        if ($expect !== '' && $expect !== (string) $old['updated_at'] && empty($p['force'])) { return ['conflict' => true, 'other' => $old]; }
        if (!$pid) { tl_journal_nullable($pdo); }
        $pdo->prepare("UPDATE research_journal SET person_id=?, title=?, body=?, result=?, next_step=?, updated_at=strftime('%Y-%m-%d %H:%M:%f','now') WHERE id=?")->execute([...$vals, $id]);
        log_change($pdo, 'research_journal', $id, 'update', 'Modification au journal : ' . $title, $old, null);
    } else {
        if (!$pid) { tl_journal_nullable($pdo); }
        $pdo->prepare("INSERT INTO research_journal(person_id, title, body, result, next_step, updated_at) VALUES(?,?,?,?,?,strftime('%Y-%m-%d %H:%M:%f','now'))")->execute($vals);
        $id = (int) $pdo->lastInsertId();
        log_change($pdo, 'research_journal', $id, 'create', 'Ajout au journal : ' . $title);
    }
    return ['id' => $id, 'row' => tl_note_row($pdo, $id)];
}

function tl_row_delete(PDO $pdo, string $src, int $id): array
{
    if (!isset(TL_SRC[$src]) || $id <= 0) { throw new LcndaBadInput('Élément introuvable.'); }
    [$table] = TL_SRC[$src][0];
    $ok = $pdo->prepare("SELECT 1 FROM {$table} WHERE id=?"); $ok->execute([$id]); $has = $ok->fetchColumn(); $ok->closeCursor();
    if (!$has) { throw new LcndaBadInput('Élément introuvable : il a peut-être été effacé ailleurs.'); }
    $undo = tresor_trash_keep($pdo, 'tl32-' . $src, array_map(static fn($x) => [$x[0], $x[1], $id], TL_SRC[$src]));
    $pdo->beginTransaction();
    try {
        foreach (array_reverse(TL_SRC[$src]) as [$t, $col]) {
            if (!$pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($t))->fetchColumn()) { continue; }
            $pdo->prepare("DELETE FROM {$t} WHERE {$col}=?")->execute([$id]);
        }
        $pdo->commit();
    } catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
    log_change($pdo, $src === 'notes' ? 'research_journal' : ($src === 'papers' ? 'family_paper' : 'meta'), $id, 'delete', 'Supprimé depuis les Trésors (↶ possible)');
    return ['ok' => true, 'undo' => $undo];
}

/** 📋 Mettre dans la liste : remèdes, phrases cultes, valeurs → Mémoire familiale (l'ancien reste, marqué, 30 jours) */
function tl_mem_adopt(PDO $pdo, array $ids): array
{
    tresors_ensure($pdo); tresor_mem_ensure($pdo);
    $kinds = "'" . implode("','", TL_MEM_KINDS) . "'";
    try { $pdo->exec("DELETE FROM tresor_items WHERE kind IN ({$kinds}) AND json_extract(data_json,'$._moved_at') IS NOT NULL AND json_extract(data_json,'$._moved_at') < date('now','-30 day')"); } catch (Throwable $_) {}
    $pairs = [];
    $get = $pdo->prepare("SELECT * FROM tresor_items WHERE id=? AND kind IN ({$kinds})");
    foreach (array_slice(array_values(array_unique(array_filter(array_map('intval', $ids)))), 0, 500) as $id) {
        $get->execute([$id]); $r = $get->fetch(PDO::FETCH_ASSOC); $get->closeCursor();
        if (!$r) { continue; }
        $d = json_decode((string) $r['data_json'], true); if (!is_array($d)) { $d = []; }
        if (!empty($d['_moved'])) { continue; }
        $item = $d; unset($item['_moved'], $item['_moved_at']);
        if (!isset($item['from']) && $r['person_id'] !== null) { $item['from'] = (string) $r['person_id']; }
        $saved = tresor_mem_save($pdo, ['kind' => $r['kind'], 'title' => (string) $r['title'] !== '' ? (string) $r['title'] : 'Sans titre', 'body' => (string) $r['body'], 'data' => $item]);
        $d['_moved'] = $saved['id']; $d['_moved_at'] = date_ici('Y-m-d');
        $pdo->prepare('UPDATE tresor_items SET data_json=? WHERE id=?')->execute([json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}', $id]);
        $pairs[] = [$id, $saved['id']];
    }
    return ['pairs' => $pairs];
}

function tl_mem_unadopt(PDO $pdo, array $pairs): array
{
    $n = 0;
    foreach (array_slice($pairs, 0, 500) as $pair) {
        if (!is_array($pair) || count($pair) < 2) { continue; }
        $id = (int) $pair[0]; $mid = preg_match('/^m(\d+)$/', (string) $pair[1], $m) ? (int) $m[1] : 0;
        if ($mid) { $k = $pdo->prepare('SELECT kind FROM family_memories WHERE id=?'); $k->execute([$mid]); $kind = $k->fetchColumn(); $k->closeCursor(); if (in_array($kind, TL_MEM_KINDS, true)) { delete_family_memory($pdo, ['id' => $mid]); } }
        $g = $pdo->prepare('SELECT data_json FROM tresor_items WHERE id=?'); $g->execute([$id]); $raw = $g->fetchColumn(); $g->closeCursor();
        if ($raw !== false) { $d = json_decode((string) $raw, true) ?: []; unset($d['_moved'], $d['_moved_at']); $pdo->prepare('UPDATE tresor_items SET data_json=? WHERE id=?')->execute([json_encode($d ?: new stdClass(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $id]); $n++; }
    }
    return ['ok' => true, 'n' => $n];
}

function tresor_listes_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor_listes') {
            $op = (string) ($_GET['op'] ?? '');
            if ($op === 'notes') { json_response(['rows' => tl_notes($pdo)]); }
            throw new LcndaBadInput('Demande inconnue.');
        }
        if ($isWrite && $action === 'tresor_listes_write') {
            if (tresor_kiosk()) { throw new LcndaBadInput('Mode consultation : rien ne peut être modifié.'); }
            $op = (string) ($payload['op'] ?? '');
            json_response(match ($op) {
                'note_save' => tl_note_save($pdo, $payload),
                'row_delete' => tl_row_delete($pdo, (string) ($payload['src'] ?? ''), safe_int($payload['id'] ?? 0)),
                'restore' => tresor_trash_restore($pdo, (string) ($payload['undo'] ?? '')),
                'mem_adopt' => tl_mem_adopt($pdo, is_array($payload['ids'] ?? null) ? $payload['ids'] : []),
                'mem_unadopt' => tl_mem_unadopt($pdo, is_array($payload['pairs'] ?? null) ? $payload['pairs'] : []),
                default => throw new LcndaBadInput('Opération inconnue.'),
            });
        }
        json_response(['error' => 'Action inconnue.'], 400);
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 400);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
