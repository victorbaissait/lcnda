<?php
declare(strict_types=1);

/**
 * Un média sert-il encore quelque part ? À demander avant d'effacer POUR DE BON un média et son fichier.
 *   media_sert_ailleurs($pdo, [12, 13]) → [12 => true] : les numéros encore utilisés ; $sauf : des tables à ne pas compter.
 *   media_fichiers_effacer($pdo, ['a.jpg']) : les fichiers partent une fois l'écriture enregistrée, et seulement si plus aucun média ne les nomme.
 * Toute la base est regardée, pas une liste de tables : clés étrangères vers les médias, colonnes « …media_id(s) », liens « sorte + numéro »,
 * et les documents qui gardent le nom du fichier (diaporama, mise en page, tableau, site…). Ce que l'app calcule toute seule sur la photo
 * (versions, empreintes, visages, pages d'un PDF…) et ses journaux ne comptent pas.
 */
const MSA_TECHNIQUE = '/^(media_(versions|originals|pages|links_new|transcription_search.*)|image_(prints|not_duplicates|dup_merges)|face_(prints|scans)|photo_media_geo|tc_media_meta|colis_media_meta|gia_fp|atelier_(pdf_text|iiif_views)|svk_escr_jobs|scan_inbox_files|phone_inbox|mm_tracks|change_log|sync_.*|tresor_trash|.*(_undo|_receipts?|_receives|_keeps|_cache|_trash|_log|_jobs|_fts.*|_index|_snapshots?|_imports|_report.*)|cx_shares|person_views.*|app_settings|meta)$/';
const MSA_LIENS = [['entity_type', 'entity_id'], ['item_type', 'item_id'], ['target_type', 'target_id'], ['target_kind', 'target_id'], ['dst_kind', 'dst_id'], ['to_type', 'to_id'], ['a_type', 'a_id'], ['b_type', 'b_id'], ['ref_kind', 'ref_id']];

function media_sert_ailleurs(PDO $pdo, array $ids, array $sauf = []): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids), static fn($i) => $i > 0)));
    if (!$ids) { return []; }
    $used = []; $names = [];
    $parts = array_map(static fn($p) => implode(',', $p), array_chunk($ids, 400));
    foreach ($parts as $in) {
        foreach ($pdo->query("SELECT id, filename, thumbnail FROM media WHERE id IN ($in)")->fetchAll(PDO::FETCH_ASSOC) as $m) {
            foreach ([$m['filename'], $m['thumbnail']] as $f) { $f = basename((string) $f); if ($f !== '') { $names[$f][] = (int) $m['id']; } }
        }
    }
    $mark = static function (string $text) use (&$used, $names): void { // le nom du fichier, écrit dans un document (JSON ou HTML)
        foreach (['~[^/\\\\"\x00-\x1f]+\.[A-Za-z0-9]{2,5}(?=["\\\\?&#]|$)~u', '~[^/\\\\"\'()<>=\s&;,?#]+\.[A-Za-z0-9]{2,5}~u'] as $re) {
            if (preg_match_all($re, $text, $m)) { foreach (array_intersect_key($names, array_flip($m[0])) as $list) { foreach ($list as $id) { $used[$id] = true; } } }
        }
    };
    foreach ($pdo->query("SELECT name, sql FROM main.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_KEY_PAIR) as $t => $sql) {
        if (preg_match(MSA_TECHNIQUE, (string) $t) || in_array($t, $sauf, true) || stripos((string) $sql, 'CREATE VIRTUAL') === 0) { continue; }
        $q = '"' . str_replace('"', '""', (string) $t) . '"';
        $cols = array_column($pdo->query("PRAGMA main.table_info($q)")->fetchAll(PDO::FETCH_ASSOC), 'name');
        $fk = []; foreach ($pdo->query("PRAGMA main.foreign_key_list($q)")->fetchAll(PDO::FETCH_ASSOC) as $f) { if ($f['table'] === 'media') { $fk[] = $f['from']; } }
        foreach ($cols as $c) {
            $cq = '"' . str_replace('"', '""', (string) $c) . '"';
            if (in_array($c, $fk, true) || preg_match('/(^|_)media_id$/', (string) $c)) {
                foreach ($parts as $in) { foreach ($pdo->query("SELECT DISTINCT $cq FROM main.$q WHERE $cq IN ($in)")->fetchAll(PDO::FETCH_COLUMN) as $id) { $used[(int) $id] = true; } }
            } elseif (preg_match('/(^|_)media_(ids|json)$/', (string) $c)) {
                foreach ($pdo->query("SELECT $cq FROM main.$q WHERE $cq<>'' AND $cq<>'[]'")->fetchAll(PDO::FETCH_COLUMN) as $v) { preg_match_all('/\d+/', (string) $v, $m); foreach (array_intersect($ids, array_map('intval', $m[0])) as $id) { $used[$id] = true; } $mark((string) $v); }
            } elseif ($names && preg_match('/json|^(data|spec|doc|body|html|content|blocks|images?|photo|portrait|cover|file(name)?)$|_(html|blocks|file|filename|image|photo)$/', (string) $c) && $t !== 'media') {
                $s = $pdo->query("SELECT $cq FROM main.$q WHERE $cq LIKE '%.%'"); // un document à la fois : certains sont gros
                while (($v = $s->fetchColumn()) !== false) { $mark((string) $v); }
            }
        }
        foreach (MSA_LIENS as [$kind, $id]) {
            if (!in_array($kind, $cols, true) || !in_array($id, $cols, true)) { continue; }
            foreach ($parts as $in) { foreach ($pdo->query("SELECT DISTINCT \"$id\" FROM main.$q WHERE \"$kind\"='media' AND \"$id\" IN ($in)")->fetchAll(PDO::FETCH_COLUMN) as $x) { $used[(int) $x] = true; } }
        }
    }
    return array_intersect_key($used, array_flip($ids));
}

function media_fichiers_effacer(PDO $pdo, array $files): void
{
    $files = array_values(array_unique(array_filter(array_map(static fn($f) => ltrim(str_replace('\\', '/', (string) $f), '/'), $files), static fn($f) => $f !== '' && !str_contains($f, '..')))); // « lots/a.jpg » reste dans son dossier
    if (!$files) { return; }
    register_shutdown_function(static function () use ($pdo, $files): void {
        try {
            if ($pdo->inTransaction()) { return; } // rien n'a été enregistré : rien ne s'efface
            $still = $pdo->prepare('SELECT 1 FROM media WHERE filename=? OR thumbnail=? UNION ALL SELECT 1 FROM media_versions WHERE filename=? LIMIT 1');
            foreach ($files as $f) { $still->execute([$f, $f, $f]); $there = $still->fetchColumn(); $still->closeCursor(); if (!$there && is_file(MEDIA_DIR . '/' . $f)) { @unlink(MEDIA_DIR . '/' . $f); } }
        } catch (Throwable $_) { /* un fichier de trop vaut mieux qu'une photo perdue */ }
    });
}
