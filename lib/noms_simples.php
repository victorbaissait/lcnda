<?php
declare(strict_types=1);

/**
 * 📷 Les photos au nom compliqué (espaces, accents, parenthèses…) que les récits, les diaporamas et les mises en page refusent : un nom simple.
 * La règle qu’ils suivent : « media/ » puis seulement A-Z a-z 0-9 . _ % - (lib/textdocs.php, lib/layout_docs.php, lib/montage_projects.php).
 * Le « % » est changé aussi : dans une adresse, il se lit comme un signe codé.
 *
 * Trois temps, notés dans la table media_renames, pour qu’une coupure au milieu se reprenne : 1. le fichier est COPIÉ sous son nouveau nom ;
 * 2. tout ce qui cite l’ancien nom est changé dans la base, en une seule transaction ; 3. l’ancien fichier est effacé. Un fichier absent du
 * disque n’est pas touché (base ouverte par deux ordinateurs, clé débranchée).
 */

require_once __DIR__ . '/photo_originaux.php';
require_once __DIR__ . '/text.php';

const NS_BATCH = 60;
/** Ce que quelqu’un a écrit : un titre égal au nom du fichier (« Acte (Zoé).jpg ») reste son titre. */
const NS_WRITTEN = ['title', 'description', 'caption', 'document_title', 'transcription', 'notes', 'note', 'comment', 'label', 'summary', 'original_name', 'orig_name', 'display_name'];

function ns_complex(string $name): bool
{
    // sans terminaison (.jpg, .pdf…) : laissé tel quel, un nom trop court ressemblerait à un mot d’un texte
    return $name !== '' && preg_match('/.\.[A-Za-z0-9]{1,8}$/D', $name) && !str_contains($name, '/') && !str_contains($name, '\\') && !str_contains($name, "\0") && !preg_match('/^[A-Za-z0-9._\-]{1,240}$/D', $name);
}

function ns_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS media_renames (id INTEGER PRIMARY KEY AUTOINCREMENT, old TEXT NOT NULL, new TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'copy', created_at TEXT NOT NULL DEFAULT '')");
}

function ns_done_count(PDO $pdo): int
{
    return db_table_exists($pdo, 'media_renames') ? (int) $pdo->query("SELECT count(*) FROM media_renames WHERE state='done'")->fetchColumn() : 0;
}

/** Les noms à changer : ceux des médias dont le fichier est là. Ceux qu’on a remis à la main (annulation) ne sont plus touchés. */
function ns_pending(PDO $pdo): array
{
    $sql = 'SELECT filename AS f FROM media UNION SELECT thumbnail FROM media';
    if (db_table_exists($pdo, 'media_versions')) { $sql .= ' UNION SELECT filename FROM media_versions'; }
    $skip = db_table_exists($pdo, 'media_renames') ? array_flip($pdo->query("SELECT old FROM media_renames WHERE state='undone'")->fetchAll(PDO::FETCH_COLUMN)) : [];
    $out = [];
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN) as $f) {
        $f = (string) $f;
        if (ns_complex($f) && !isset($skip[$f]) && is_file(MEDIA_DIR . '/' . $f) && !is_link(MEDIA_DIR . '/' . $f)) { $out[] = $f; }
    }
    return $out;
}

/** Ce qui reste à faire (noms compliqués, passage ou annulation coupés) : une lecture, pour ne lancer « media_names_run » que s’il le faut */
function ns_todo(PDO $pdo): int
{
    $cut = db_table_exists($pdo, 'media_renames') ? (int) $pdo->query("SELECT count(*) FROM media_renames WHERE state IN ('copy','db','uncopy','undb')")->fetchColumn() : 0;
    return $cut + count(ns_pending($pdo));
}

/** « Acte (Zoé) #2.JPG » → « Acte-Zoe-2.jpg », jamais un nom déjà pris */
function ns_new_name(string $old, array &$taken): string
{
    $ext = strtolower((string) pathinfo($old, PATHINFO_EXTENSION));
    $ext = preg_match('/^[a-z0-9]{1,8}$/', $ext) ? $ext : '';
    $base = $ext === '' ? $old : substr($old, 0, -strlen($ext) - 1);
    $base = trim((string) preg_replace('/[^A-Za-z0-9_]+/', '-', ascii_fold($base)), '-_');
    $base = substr($base, 0, 80) ?: 'photo';
    for ($i = 1; ; $i++) {
        $name = $base . ($i > 1 ? '-' . $i : '') . ($ext !== '' ? '.' . $ext : '');
        if (!isset($taken[strtolower($name)]) && !file_exists(MEDIA_DIR . '/' . $name)) { $taken[strtolower($name)] = true; return $name; }
    }
}

/** Toutes les façons d’écrire un chemin : tel quel, dans une adresse, dans du HTML, dans du JSON (et du JSON dans du JSON). */
function ns_forms(string $name): array
{
    $enc = rawurlencode($name);
    $forms = [$name, $enc,
        strtr($enc, ['%21' => '!', '%27' => "'", '%28' => '(', '%29' => ')', '%2A' => '*']), // encodeURIComponent
        strtr($enc, ['%21' => '!', '%27' => "'", '%28' => '(', '%29' => ')', '%2A' => '*', '%23' => '#', '%24' => '$', '%26' => '&', '%2B' => '+', '%2C' => ',', '%3A' => ':', '%3B' => ';', '%3D' => '=', '%3F' => '?', '%40' => '@']), // encodeURI
        htmlspecialchars($name, ENT_QUOTES | ENT_HTML5), htmlspecialchars($name, ENT_COMPAT), htmlspecialchars($name, ENT_QUOTES | ENT_HTML401)];
    foreach ([0, JSON_UNESCAPED_UNICODE] as $f) {
        $j = substr((string) json_encode($name, $f), 1, -1);
        $forms[] = $j;
        $forms[] = substr((string) json_encode($j, $f), 1, -1);
    }
    return array_values(array_unique(array_filter($forms, static fn($v) => $v !== '')));
}

/** La table de remplacement : un nom n’est changé que là où c’est un chemin (après « media/ », ou seul entre guillemets). */
function ns_map(array $pairs): array
{
    $map = [];
    foreach ($pairs as $old => $new) {
        foreach (ns_forms((string) $old) as $v) {
            foreach (['media/', 'media\\/', 'media\\\\\\/', 'media%2F', 'file='] as $p) { $map[$p . $v] = $p . $new; }
            foreach (['"', '\\"', "'"] as $q) { $map[$q . $v . $q] = $q . $new . $q; }
        }
    }
    return $map;
}

/** Change, dans toutes les colonnes de texte de toutes les tables, ce qui cite ces noms. À appeler dans une transaction. */
function ns_rewrite(PDO $pdo, array $pairs, bool $reverse = false): void
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS media_rename_cells(id INTEGER PRIMARY KEY, tbl TEXT, col TEXT, rid INTEGER, before TEXT, after TEXT)');
    $map = ns_map($pairs);
    if ($reverse) { ns_restore_cells($pdo, $pairs); }
    $names = array_map('strval', array_keys($pairs));
    $tables = $pdo->query("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_KEY_PAIR);
    $virtual = array_keys(array_filter($tables, static fn($sql) => stripos((string) $sql, 'CREATE VIRTUAL') === 0));
    foreach (array_keys($tables) as $t) {
        $t = (string) $t;
        if ($t === 'media_renames' || $t === 'media_rename_cells' || $t === PO_TABLE || in_array($t, $virtual, true)) { continue; }
        foreach ($virtual as $v) { if (str_starts_with($t, $v . '_')) { continue 2; } }
        $qt = '"' . str_replace('"', '""', $t) . '"';
        foreach ($pdo->query("PRAGMA table_info({$qt})")->fetchAll(PDO::FETCH_ASSOC) as $col) {
            $c = '"' . str_replace('"', '""', (string) $col['name']) . '"';
            $in = implode(',', array_fill(0, count($names), '?'));
            $byRow = stripos((string) $tables[$t], 'WITHOUT ROWID') === false;
            $written = in_array(strtolower((string) $col['name']), NS_WRITTEN, true);
            $s = $pdo->prepare('SELECT ' . ($byRow ? 'rowid, ' : 'DISTINCT NULL, ') . "{$c} FROM {$qt} WHERE typeof({$c})='text' AND ({$c} IN ({$in}) OR instr({$c},'media')>0 OR instr({$c},'\"')>0 OR instr({$c},'file=')>0)");
            $s->execute($names);
            $changes = [];
            while (($row = $s->fetch(PDO::FETCH_NUM)) !== false) {
                $v = (string) $row[1];
                $w = !isset($pairs[$v]) ? strtr($v, $map) : ($written ? $v : (string) $pairs[$v]);
                if ($w !== $v) { $changes[] = [$w, $v, $row[0]]; }
            }
            $s->closeCursor();
            if (!$changes) { continue; }
            $u = $pdo->prepare("UPDATE {$qt} SET {$c}=? WHERE " . ($byRow ? 'rowid=CAST(? AS INTEGER)' : "{$c}=?"));
            $j = $pdo->prepare('INSERT INTO media_rename_cells(tbl, col, rid, before, after) VALUES(?,?,CAST(? AS INTEGER),?,?)');
            foreach ($changes as [$w, $v, $rid]) {
                $u->execute([$w, $byRow ? $rid : $v]);
                // ce que la case disait avant : « ↺ Remettre les anciens noms » la rend à la lettre près
                if ($byRow && !$reverse) { $j->execute([$t, (string) $col['name'], $rid, $v, $w]); }
            }
        }
    }
    foreach ($pairs as $old => $new) { po_rename($pdo, (string) $old, (string) $new); }
}

/** Les cases notées au renommage et pas retouchées depuis reprennent leur texte exact. $pairs : nouveau → ancien. */
function ns_restore_cells(PDO $pdo, array $pairs): void
{
    $forward = ns_map(array_flip($pairs));
    $drop = $pdo->prepare('DELETE FROM media_rename_cells WHERE id=CAST(? AS INTEGER)');
    foreach ($pdo->query('SELECT * FROM media_rename_cells ORDER BY id DESC')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $before = (string) $r['before'];
        $whole = array_search($before, $pairs, true); // la case ne contenait que le nom
        if (($whole !== false ? (string) $whole : strtr($before, $forward)) !== (string) $r['after']) { continue; }
        $qt = '"' . str_replace('"', '""', (string) $r['tbl']) . '"';
        $c = '"' . str_replace('"', '""', (string) $r['col']) . '"';
        if (db_table_exists($pdo, (string) $r['tbl'])) { $pdo->prepare("UPDATE {$qt} SET {$c}=? WHERE rowid=CAST(? AS INTEGER) AND {$c}=?")->execute([$before, $r['rid'], $r['after']]); }
        $drop->execute([$r['id']]);
    }
}

/** Les deux réglages gardés en fichiers qui peuvent citer une photo, et les listes calculées (refaites à la demande). */
function ns_files(array $pairs): void
{
    $map = ns_map($pairs);
    foreach (['site-defaults.json', 'site-presentation.json'] as $f) {
        $p = DATA_DIR . '/' . $f;
        if (!is_file($p)) { continue; }
        $old = (string) file_get_contents($p); $new = strtr($old, $map);
        if ($new !== $old) { file_replace_bytes($p, $new); }
    }
    foreach ([...(glob(DATA_DIR . '/cache/vis-*.json') ?: []), DATA_DIR . '/cache/media-sha1.json'] as $f) { if (is_file($f)) { @unlink($f); } }
}

function ns_copy(string $from, string $to): bool
{
    if (is_file($to)) { return md5_file($to) === md5_file($from); }
    if (@copy($from, $to . '.part') && md5_file($to . '.part') === md5_file($from) && @rename($to . '.part', $to)) { @touch($to, (int) filemtime($from)); return true; }
    @unlink($to . '.part');
    return false;
}

/** Fait les trois temps pour ces lignes du journal (reprise comprise). $final : l’état à la fin. */
function ns_apply(PDO $pdo, array $rows, bool $reverse): array
{
    $pairs = []; $todo = [];
    foreach ($rows as $r) {
        [$from, $to] = $reverse ? [$r['new'], $r['old']] : [$r['old'], $r['new']];
        $db = in_array($r['state'], ['db', 'undb'], true);
        if (!$db) {
            if (!is_file(MEDIA_DIR . '/' . $from) || !ns_copy(MEDIA_DIR . '/' . $from, MEDIA_DIR . '/' . $to)) {
                if (!$reverse) { $pdo->prepare('DELETE FROM media_renames WHERE id=?')->execute([(int) $r['id']]); } // absent ou plus de place : on ne change rien
                continue;
            }
            $pairs[$from] = $to;
        }
        $todo[] = [(int) $r['id'], (string) $from, (string) $to];
    }
    if ($pairs) {
        $pdo->exec('BEGIN IMMEDIATE'); // un seul ordinateur (ou une seule fenêtre) écrit
        try {
            ns_rewrite($pdo, $pairs, $reverse);
            $u = $pdo->prepare('UPDATE media_renames SET state=? WHERE old=? AND new=?');
            foreach ($pairs as $from => $to) { $u->execute($reverse ? ['undb', (string) $to, (string) $from] : ['db', (string) $from, (string) $to]); }
            $pdo->exec('COMMIT');
        } catch (Throwable $e) {
            $pdo->exec('ROLLBACK');
            throw $e;
        }
    }
    $done = [];
    $all = [];
    foreach ($todo as [$id, $from, $to]) { $all[$from] = $to; }
    if ($all) { ns_files($all); }
    foreach ($todo as [$id, $from, $to]) {
        $a = MEDIA_DIR . '/' . $from; $b = MEDIA_DIR . '/' . $to;
        if (is_file($a) && is_file($b) && md5_file($a) === md5_file($b)) { @unlink($a); }
        $pdo->prepare('UPDATE media_renames SET state=? WHERE id=?')->execute([$reverse ? 'undone' : 'done', $id]);
        $done[$from] = $to;
    }
    return $done;
}

/** Un seul passage à la fois ; rend null si un autre est en cours. */
function ns_locked(callable $fn): mixed
{
    $fh = @fopen(DATA_DIR . '/noms-simples.lock', 'c');
    if ($fh && !flock($fh, LOCK_EX | LOCK_NB)) { fclose($fh); return null; }
    try { return $fn(); } finally { if ($fh) { flock($fh, LOCK_UN); fclose($fh); } }
}

/** Un paquet de photos renommées : {renamed: {ancien: nouveau}, remaining, total}. $again : « ↷ Rétablir » après une annulation. */
function ns_run(PDO $pdo, bool $again = false): array
{
    $res = ns_locked(static function () use ($pdo, $again): array {
        @set_time_limit(300);
        $done = [];
        if ($again && db_table_exists($pdo, 'media_renames')) { $pdo->exec("DELETE FROM media_renames WHERE state='undone'"); }
        if (db_table_exists($pdo, 'media_renames')) {
            // reprise d’un passage coupé, puis d’une annulation coupée
            $done += ns_apply($pdo, $pdo->query("SELECT * FROM media_renames WHERE state IN ('copy','db') ORDER BY id")->fetchAll(PDO::FETCH_ASSOC), false);
            ns_apply($pdo, $pdo->query("SELECT * FROM media_renames WHERE state IN ('uncopy','undb') ORDER BY id")->fetchAll(PDO::FETCH_ASSOC), true);
        }
        $pending = ns_pending($pdo);
        if ($pending) {
            ns_ensure($pdo);
            $taken = [];
            foreach ($pdo->query('SELECT filename FROM media UNION SELECT thumbnail FROM media')->fetchAll(PDO::FETCH_COLUMN) as $f) { $taken[strtolower((string) $f)] = true; }
            $rows = [];
            $ins = $pdo->prepare('INSERT INTO media_renames(old, new, state, created_at) VALUES(?,?,?,?)');
            foreach (array_slice($pending, 0, NS_BATCH) as $old) {
                $new = ns_new_name($old, $taken);
                $ins->execute([$old, $new, 'copy', date('c')]);
                $rows[] = ['id' => (int) $pdo->lastInsertId(), 'old' => $old, 'new' => $new, 'state' => 'copy'];
            }
            $done += ns_apply($pdo, $rows, false);
            if ($done) { log_change($pdo, 'media', null, 'update', count($done) === 1 ? 'Une photo au nom compliqué renommée' : count($done) . ' photos au nom compliqué renommées'); }
        }
        $left = max(0, count($pending) - NS_BATCH);
        return ['renamed' => (object) $done, 'remaining' => $done || !$pending ? $left : 0, 'total' => ns_done_count($pdo)];
    });
    return $res ?? ['renamed' => (object) [], 'remaining' => 0, 'total' => ns_done_count($pdo), 'busy' => true];
}

/** ↺ Remettre les anciens noms (tous ceux qui ont été changés). */
function ns_undo(PDO $pdo): array
{
    $res = ns_locked(static function () use ($pdo): array {
        @set_time_limit(600);
        if (!db_table_exists($pdo, 'media_renames')) { return ['restored' => (object) []]; }
        $done = [];
        $rows = $pdo->query("SELECT * FROM media_renames WHERE state IN ('done','uncopy','undb') ORDER BY id DESC")->fetchAll(PDO::FETCH_ASSOC);
        foreach (array_chunk($rows, NS_BATCH) as $part) {
            $u = $pdo->prepare("UPDATE media_renames SET state='uncopy' WHERE id=? AND state='done'");
            foreach ($part as &$r) { $u->execute([(int) $r['id']]); if ($r['state'] === 'done') { $r['state'] = 'uncopy'; } }
            unset($r);
            $done += ns_apply($pdo, $part, true);
        }
        // un fichier absent ici reste renommé (rien n’est cassé)
        $pdo->exec("UPDATE media_renames SET state='done' WHERE state='uncopy'");
        if ($done) { log_change($pdo, 'media', null, 'update', count($done) === 1 ? 'Un ancien nom de photo remis' : count($done) . ' anciens noms de photo remis'); }
        return ['restored' => (object) $done];
    });
    return $res ?? ['restored' => (object) [], 'busy' => true];
}
