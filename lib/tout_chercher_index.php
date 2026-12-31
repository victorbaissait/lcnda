<?php
declare(strict_types=1);

/*
 * 🔎 Tout chercher ++ : l'index du texte (FTS5) qui rend la recherche rapide sur une très grosse base.
 *
 *  Une table FTS5 par sorte (tc_fts_person, tc_fts_source, tc_fts_act, tc_fts_media, tc_fts_investigation, tc_fts_place,
 *  tc_fts_journal, tc_fts_sheet) : rowid = le numéro de la ligne, body = tout son texte cherchable (une personne : noms,
 *  autres noms, métier, notes, titres et descriptions de ses événements, lieux de ses événements). Sans accents
 *  (tokenize « unicode61 remove_diacritics 2 »), avec des index de début de mot (prefix '2 3').
 *  Tenu à jour par des déclencheurs SQLite (tc_fts_*), d'où que vienne le changement. Leur texte exact est connu
 *  ici : drop_unexpected_schema_objects() (lib/bootstrap.php) les garde grâce à tc_fts_trigger_allowed(), comme ceux
 *  de lib/calc_cache.php. Pendant un gros import (calc_gen_suspend) ils sont retirés ; tout_chercher_index_ensure()
 *  voit qu'ils manquent, les remet et refait l'index (une fois).
 *  Pas de migration numérotée : tout_chercher_index_ensure() crée ce qui manque et remplit l'index la première fois.
 *  Chaque déclencheur avance aussi le tampon tc_stamp : avec les jetons de data_gen (lib/calc_cache.php), il fait la
 *  « version des données » (tc_data_version) qui invalide les résultats gardés en mémoire par la page.
 *  Aussi : les index SQL des colonnes qui servent de filtres (tc_idx_*), et l'index léger des 🧰 Données installées
 *  (fichier à part, DATA_DIR/cache/tc-donnees.sqlite : jamais dans la généalogie).
 */

const TC_FTS_TOKENIZE = "tokenize='unicode61 remove_diacritics 2', prefix='2 3'";

function tc_ix_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

function tc_ix_cols(PDO $pdo, string $t): array
{
    try { return array_column($pdo->query('PRAGMA table_info("' . str_replace('"', '""', $t) . '")')->fetchAll(PDO::FETCH_ASSOC), 'name'); } catch (Throwable $_) { return []; }
}

/**
 * Les sortes indexées : table, texte d'une ligne (X = la ligne), et ce qui le change :
 * deps = [[table, colonnes surveillées (UPDATE OF) ou null, numéro(s) touchés côté NEW (SQL d'un ensemble, NEW.…), côté OLD, condition WHEN ou '']].
 */
function tc_fts_defs(PDO $pdo): array
{
    $D = [];
    $co = static fn(string $c) => "COALESCE($c,'')";
    if (tc_ix_has_table($pdo, 'persons')) {
        $D['person'] = ['table' => 'persons',
            'doc' => "COALESCE(X.first_name,'')||' '||COALESCE(X.middle_name,'')||' '||COALESCE(X.last_name,'')||' '||COALESCE(X.occupation,'')"
                . "||' '||COALESCE((SELECT group_concat(COALESCE(n.title,'')||' '||COALESCE(n.body,''),' ') FROM notes n WHERE n.entity_type='person' AND n.entity_id=X.id),'')"
                . "||' '||COALESCE((SELECT group_concat(COALESCE(v.first_name,'')||' '||COALESCE(v.last_name,''),' ') FROM name_variants v WHERE v.person_id=X.id),'')"
                . "||' '||COALESCE((SELECT group_concat(COALESCE(e.title,'')||' '||COALESCE(e.description,'')||' '||COALESCE(pl.name,''),' ') FROM events e LEFT JOIN places pl ON pl.id=e.place_id WHERE e.person_id=X.id),'')",
            'self' => ['first_name', 'middle_name', 'last_name', 'occupation'],
            'deps' => [['notes', ['title', 'body', 'entity_id', 'entity_type'], 'NEW.entity_id', 'OLD.entity_id', "{R}.entity_type='person'"],
                ['name_variants', ['first_name', 'last_name', 'person_id'], 'NEW.person_id', 'OLD.person_id', ''],
                ['events', ['title', 'description', 'place_id', 'person_id'], 'NEW.person_id', 'OLD.person_id', '{R}.person_id IS NOT NULL'],
                ['places', ['name'], 'SELECT person_id FROM events WHERE place_id=NEW.id AND person_id IS NOT NULL', null, '']]];
    }
    if (tc_ix_has_table($pdo, 'sources')) {
        $sc = array_values(array_intersect(['title', 'author', 'agency', 'publication', 'text', 'archive_cote'], tc_ix_cols($pdo, 'sources')));
        $D['source'] = ['table' => 'sources', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $sc))
            . (tc_ix_has_table($pdo, 'source_links') ? "||' '||COALESCE((SELECT group_concat(COALESCE(sl.page,'')||' '||COALESCE(sl.note,''),' ') FROM source_links sl WHERE sl.source_record_id=X.id),'')" : ''),
            'self' => $sc,
            'deps' => tc_ix_has_table($pdo, 'source_links') ? [['source_links', ['page', 'note', 'source_record_id'], 'NEW.source_record_id', 'OLD.source_record_id', '']] : []];
    }
    if (tc_ix_has_table($pdo, 'act_transcriptions')) {
        $ac = array_values(array_intersect(['title', 'place', 'source', 'body', 'date_text'], tc_ix_cols($pdo, 'act_transcriptions')));
        $D['act'] = ['table' => 'act_transcriptions', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $ac)), 'self' => $ac, 'deps' => []];
    }
    if (tc_ix_has_table($pdo, 'media')) {
        $mc = array_values(array_intersect(['title', 'description', 'document_title', 'document_reference', 'transcription', 'archive_series', 'correspondent_name'], tc_ix_cols($pdo, 'media')));
        $hasAct = tc_ix_has_table($pdo, 'act_transcriptions') && in_array('media_id', tc_ix_cols($pdo, 'act_transcriptions'), true);
        $D['media'] = ['table' => 'media', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $mc))
            . ($hasAct ? "||' '||COALESCE((SELECT group_concat(COALESCE(a.body,''),' ') FROM act_transcriptions a WHERE a.media_id=X.id),'')" : ''),
            'self' => $mc, 'deps' => $hasAct ? [['act_transcriptions', ['body', 'media_id'], 'NEW.media_id', 'OLD.media_id', '{R}.media_id IS NOT NULL']] : []];
    }
    if (tc_ix_has_table($pdo, 'investigations')) {
        $ic = array_values(array_intersect(['title', 'question', 'known_facts', 'documents'], tc_ix_cols($pdo, 'investigations')));
        $hasIt = tc_ix_has_table($pdo, 'investigation_items');
        $D['investigation'] = ['table' => 'investigations', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $ic))
            . ($hasIt ? "||' '||COALESCE((SELECT group_concat(COALESCE(it.title,'')||' '||COALESCE(it.notes,''),' ') FROM investigation_items it WHERE it.investigation_id=X.id),'')" : ''),
            'self' => $ic, 'deps' => $hasIt ? [['investigation_items', ['title', 'notes', 'investigation_id'], 'NEW.investigation_id', 'OLD.investigation_id', '']] : []];
    }
    if (tc_ix_has_table($pdo, 'places')) {
        $pc = array_values(array_intersect(['name', 'alternate_names', 'county', 'state', 'country', 'description'], tc_ix_cols($pdo, 'places')));
        $D['place'] = ['table' => 'places', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $pc)), 'self' => $pc, 'deps' => []];
    }
    if (tc_ix_has_table($pdo, 'research_journal')) {
        $jc = array_values(array_intersect(['title', 'body', 'result', 'next_step'], tc_ix_cols($pdo, 'research_journal')));
        $D['journal'] = ['table' => 'research_journal', 'doc' => implode("||' '||", array_map(static fn($c) => $co("X.$c"), $jc)), 'self' => $jc, 'deps' => []];
    }
    if (tc_ix_has_table($pdo, 'topic_sheets')) {
        // le texte des blocs : toutes les valeurs texte du JSON (json_tree les décode, accents compris)
        $D['sheet'] = ['table' => 'topic_sheets', 'doc' => "COALESCE(X.title,'')||' '||COALESCE(X.subtitle,'')||' '||COALESCE((SELECT group_concat(j.value,' ') FROM json_tree(CASE WHEN json_valid(X.data_json) THEN X.data_json ELSE '{}' END) j WHERE j.type='text'),'')",
            'self' => ['title', 'subtitle', 'data_json'], 'deps' => []];
    }
    foreach ($D as &$d) { if (trim((string) $d['doc']) === '') { $d['doc'] = "''"; } }
    unset($d);
    return $D;
}

/** remettre le texte des lignes $set (SQL d'un ensemble de numéros) dans l'index de la sorte $k */
function tc_fts_refresh_sql(string $k, array $d, string $set): string
{
    return "DELETE FROM tc_fts_{$k} WHERE rowid IN ({$set}); INSERT INTO tc_fts_{$k}(rowid, body) SELECT X.id, {$d['doc']} FROM {$d['table']} X WHERE X.id IN ({$set});";
}

/** le texte exact de chaque déclencheur (nom => CREATE TRIGGER …) */
function tc_fts_triggers(PDO $pdo, ?array $defs = null): array
{
    $defs ??= tc_fts_defs($pdo);
    $out = [];
    $bump = 'UPDATE tc_stamp SET n=n+1 WHERE k=1;';
    foreach ($defs as $k => $d) {
        $t = $d['table'];
        $out["tc_fts_{$k}_ai"] = "CREATE TRIGGER tc_fts_{$k}_ai AFTER INSERT ON \"{$t}\" BEGIN " . tc_fts_refresh_sql($k, $d, 'NEW.id') . " {$bump} END";
        $cols = implode(', ', array_map(static fn($c) => '"' . $c . '"', $d['self']));
        if ($cols !== '') { $out["tc_fts_{$k}_au"] = "CREATE TRIGGER tc_fts_{$k}_au AFTER UPDATE OF {$cols} ON \"{$t}\" BEGIN " . tc_fts_refresh_sql($k, $d, 'NEW.id') . " {$bump} END"; }
        $out["tc_fts_{$k}_ad"] = "CREATE TRIGGER tc_fts_{$k}_ad AFTER DELETE ON \"{$t}\" BEGIN DELETE FROM tc_fts_{$k} WHERE rowid=OLD.id; {$bump} END";
        foreach ($d['deps'] as $i => [$dt, $dcols, $newSet, $oldSet, $when]) {
            if (!tc_ix_has_table($pdo, $dt)) { continue; }
            $have = tc_ix_cols($pdo, $dt);
            $dcols = array_values(array_intersect($dcols ?? [], $have));
            $wN = $when !== '' ? ' WHEN ' . str_replace('{R}', 'NEW', $when) : '';
            $wO = $when !== '' ? ' WHEN ' . str_replace('{R}', 'OLD', $when) : '';
            $n = "tc_fts_{$k}_d{$i}";
            if ($oldSet !== null) {
                $out["{$n}i"] = "CREATE TRIGGER {$n}i AFTER INSERT ON \"{$dt}\"{$wN} BEGIN " . tc_fts_refresh_sql($k, $d, $newSet) . " {$bump} END";
                $out["{$n}d"] = "CREATE TRIGGER {$n}d AFTER DELETE ON \"{$dt}\"{$wO} BEGIN " . tc_fts_refresh_sql($k, $d, $oldSet) . " {$bump} END";
            }
            if ($dcols) {
                $both = $oldSet !== null ? "SELECT {$newSet} UNION SELECT {$oldSet}" : $newSet;
                $out["{$n}u"] = "CREATE TRIGGER {$n}u AFTER UPDATE OF " . implode(', ', array_map(static fn($c) => '"' . $c . '"', $dcols)) . " ON \"{$dt}\" BEGIN " . tc_fts_refresh_sql($k, $d, $both) . " {$bump} END";
            }
        }
    }
    return $out;
}

/** 🛡 pour drop_unexpected_schema_objects() : ce déclencheur est-il mot pour mot l'un des nôtres ? */
function tc_fts_trigger_allowed(PDO $pdo, string $name, ?string $sql): bool
{
    static $memo = [];
    $k = spl_object_id($pdo);
    try { $memo[$k] ??= tc_fts_triggers($pdo); } catch (Throwable $_) { return false; }
    return $sql !== null && isset($memo[$k][$name]) && $memo[$k][$name] === $sql;
}

/** gros import : les déclencheurs sont retirés (ils ralentiraient chaque ligne) ; l'index sera refait à la première recherche */
function tc_fts_suspend(PDO $pdo): void
{
    try { foreach ($pdo->query("SELECT name FROM sqlite_master WHERE type='trigger' AND substr(name, 1, 7)='tc_fts_'")->fetchAll(PDO::FETCH_COLUMN) as $n) { $pdo->exec('DROP TRIGGER IF EXISTS "' . str_replace('"', '""', (string) $n) . '"'); } }
    catch (Throwable $_) {}
}

/** les index SQL des colonnes qui servent de filtres (années, sortes d'événements, sexe, dates d'ajout, coordonnées) */
function tc_sql_indexes(PDO $pdo): void
{
    $want = ['tc_idx_events_year' => 'events(year)', 'tc_idx_events_type_year' => 'events(event_type_id, year)', 'tc_idx_persons_gender' => 'persons(gender, living_status)',
        'tc_idx_persons_created' => 'persons(created_at)', 'tc_idx_places_latlon' => 'places(latitude, longitude)', 'tc_idx_media_created' => 'media(created_at)',
        'tc_idx_persons_occupation' => 'persons(occupation COLLATE NOCASE)'];
    foreach ($want as $name => $on) {
        $t = strstr($on, '(', true);
        if (!tc_ix_has_table($pdo, $t)) { continue; }
        try { $pdo->exec("CREATE INDEX IF NOT EXISTS {$name} ON {$on}"); } catch (Throwable $_) {}
    }
}

/**
 * Crée (et remplit la première fois) l'index, les déclencheurs et les index SQL. Une fois par requête.
 * → ['ok' => bool, 'kinds' => [sorte => true], 'built' => [sortes refaites], 'ms' => durée]
 */
function tout_chercher_index_ensure(PDO $pdo): array
{
    static $done = [];
    $key = spl_object_id($pdo);
    if (isset($done[$key])) { return $done[$key]; }
    $t0 = microtime(true);
    $res = ['ok' => false, 'kinds' => [], 'built' => [], 'ms' => 0];
    try {
        $defs = tc_fts_defs($pdo);
        $want = tc_fts_triggers($pdo, $defs);
        $have = $pdo->query("SELECT name, sql FROM sqlite_master WHERE type='trigger' AND substr(name, 1, 7)='tc_fts_'")->fetchAll(PDO::FETCH_KEY_PAIR);
        $tables = $pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND substr(name, 1, 7)='tc_fts_'")->fetchAll(PDO::FETCH_COLUMN);
        $metaOk = tc_ix_has_table($pdo, 'tc_fts_meta');
        $meta = $metaOk ? $pdo->query('SELECT kind, sig FROM tc_fts_meta')->fetchAll(PDO::FETCH_KEY_PAIR) : [];
        $todo = [];
        foreach ($defs as $k => $d) {
            $sig = md5($d['doc'] . '|' . implode('|', array_map(static fn($n) => $want[$n] ?? '', array_filter(array_keys($want), static fn($n) => str_starts_with($n, "tc_fts_{$k}_")))));
            $mine = array_filter($want, static fn($n) => str_starts_with($n, "tc_fts_{$k}_"), ARRAY_FILTER_USE_KEY);
            $trigOk = !array_filter($mine, static fn($sql, $n) => ($have[$n] ?? null) !== $sql, ARRAY_FILTER_USE_BOTH);
            if (!in_array("tc_fts_{$k}", $tables, true) || !$trigOk || ($meta[$k] ?? '') !== $sig) { $todo[$k] = $sig; }
        }
        $stale = array_diff(array_keys($have), array_keys($want));
        if ($todo || $stale || !$metaOk || !tc_ix_has_table($pdo, 'tc_stamp')) {
            $own = !$pdo->inTransaction();
            if ($own) { $pdo->beginTransaction(); }
            try {
                $pdo->exec('CREATE TABLE IF NOT EXISTS tc_fts_meta (kind TEXT PRIMARY KEY, sig TEXT NOT NULL, built_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
                $pdo->exec('CREATE TABLE IF NOT EXISTS tc_stamp (k INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)');
                $pdo->exec('INSERT OR IGNORE INTO tc_stamp(k, n) VALUES(1, 0)');
                foreach ($stale as $n) { $pdo->exec('DROP TRIGGER IF EXISTS "' . str_replace('"', '""', (string) $n) . '"'); }
                foreach ($todo as $k => $sig) {
                    $d = $defs[$k];
                    foreach (array_keys($want) as $n) { if (str_starts_with($n, "tc_fts_{$k}_")) { $pdo->exec('DROP TRIGGER IF EXISTS "' . $n . '"'); } }
                    $pdo->exec("DROP TABLE IF EXISTS tc_fts_{$k}");
                    $pdo->exec("CREATE VIRTUAL TABLE tc_fts_{$k} USING fts5(body, " . TC_FTS_TOKENIZE . ')');
                    $pdo->exec("INSERT INTO tc_fts_{$k}(rowid, body) SELECT X.id, {$d['doc']} FROM {$d['table']} X");
                    foreach ($want as $n => $sql) { if (str_starts_with($n, "tc_fts_{$k}_")) { $pdo->exec($sql); } }
                    $pdo->prepare('INSERT OR REPLACE INTO tc_fts_meta(kind, sig, built_at) VALUES(?, ?, CURRENT_TIMESTAMP)')->execute([$k, $sig]);
                    $res['built'][] = $k;
                }
                $pdo->exec('UPDATE tc_stamp SET n=n+1 WHERE k=1');
                if ($own) { $pdo->commit(); }
            } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
        }
        tc_sql_indexes($pdo);
        foreach (array_keys($defs) as $k) { $res['kinds'][$k] = true; }
        $res['ok'] = true;
    } catch (Throwable $e) {
        // base en lecture seule, FTS5 absent… : la recherche marche comme avant (LIKE), en plus lent
        error_log('[tout chercher] index : ' . $e->getMessage());
        $res['kinds'] = [];
        try { foreach ($pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND substr(name, 1, 7)='tc_fts_' AND name NOT IN ('tc_fts_meta')")->fetchAll(PDO::FETCH_COLUMN) as $t) {
            $k = substr((string) $t, 7); if (!str_contains($k, '_')) { $res['kinds'][$k] = true; } } } catch (Throwable $_) {}
        $res['ok'] = (bool) $res['kinds'];
    }
    $res['ms'] = (int) round((microtime(true) - $t0) * 1000);
    return $done[$key] = $res;
}

/** la version des données : change à chaque ligne ajoutée, modifiée ou supprimée (data_gen + tc_stamp) */
function tc_data_version(PDO $pdo): string
{
    $bits = [];
    try { $bits[] = json_encode($pdo->query('SELECT tbl, tok FROM data_gen ORDER BY tbl')->fetchAll(PDO::FETCH_KEY_PAIR)); } catch (Throwable $_) { $bits[] = 'x'; }
    try { $bits[] = (string) $pdo->query('SELECT n FROM tc_stamp WHERE k=1')->fetchColumn(); } catch (Throwable $_) { $bits[] = 'y'; }
    return substr(md5(implode('|', $bits)), 0, 16);
}

/* ═════════════════════════════ 🧰 Données installées : un index léger des noms, lieux et années ═════════════════════════════ */

/** le fichier de l'index des données (à part de la généalogie : DATA_DIR/cache) */
function tc_data_pdo(): ?PDO
{
    static $p = false;
    if ($p !== false) { return $p; }
    $p = null;
    if (!defined('DATA_DIR')) { return null; }
    $dir = DATA_DIR . '/cache';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { return null; }
    try {
        $x = new PDO('sqlite:' . $dir . '/tc-donnees.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
        $x->exec('PRAGMA busy_timeout = 5000');
        if (strtolower((string) $x->query('PRAGMA journal_mode')->fetchColumn()) !== 'wal') { $x->exec('PRAGMA journal_mode = WAL'); }
        $x->exec("CREATE VIRTUAL TABLE IF NOT EXISTS d USING fts5(src UNINDEXED, title, place, y1 UNINDEXED, y2 UNINDEXED, row UNINDEXED, " . TC_FTS_TOKENIZE . ')');
        $x->exec('CREATE TABLE IF NOT EXISTS src (id TEXT PRIMARY KEY, sig TEXT NOT NULL, pos INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, n INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
        $p = $x;
    } catch (Throwable $e) { error_log('[tout chercher] index des données : ' . $e->getMessage()); }
    return $p;
}

/** la signature d'un jeu de données serveur (lib/listes_donnees.php) : son fichier (chemin, date, taille) */
function tc_data_sig(string $id, PDO $pack): string
{
    $bits = [$id, 'r2']; // (r2 : la forme des lignes ; la changer refait les index)
    try { foreach ($pack->query('PRAGMA database_list')->fetchAll(PDO::FETCH_ASSOC) as $r) { $f = (string) ($r['file'] ?? ''); if ($f !== '' && is_file($f)) { $bits[] = $f . ':' . filemtime($f) . ':' . filesize($f); } } } catch (Throwable $_) {}
    return md5(implode('|', $bits));
}

/** le titre, le lieu, les années et la ligne gardée (petite) d'une ligne d'un jeu de données */
function tc_data_row(array $def, array $r): array
{
    $text = $def['text'] ?? [];
    $title = ''; $place = [];
    foreach ($text as $i => $k) { $v = trim((string) ($r[$k] ?? '')); if ($v === '') { continue; } if ($title === '') { $title = $v; } elseif ($v !== $title && !in_array($v, $place, true)) { $place[] = $v; } }
    foreach (['nom' => 'prenoms', 'name' => null] as $a => $b) { if ($b && isset($r[$a], $r[$b]) && $title === (string) $r[$a]) { $title = trim($r[$a] . ' ' . $r[$b]); } }
    foreach (['lieu', 'place', 'commune', 'zone', 'region', 'country', 'dep'] as $k) { if (isset($r[$k]) && is_scalar($r[$k]) && trim((string) $r[$k]) !== '' && !in_array(trim((string) $r[$k]), $place, true) && trim((string) $r[$k]) !== $title) { $place[] = trim((string) $r[$k]); } }
    $y1 = isset($def['y1'], $r[$def['y1']]) && is_numeric($r[$def['y1']]) ? (int) $r[$def['y1']] : null;
    $y2 = isset($def['y2'], $r[$def['y2']]) && is_numeric($r[$def['y2']]) ? (int) $r[$def['y2']] : $y1;
    $keep = [];
    foreach ($r as $k => $v) { if (is_scalar($v) && $v !== '' && mb_strlen((string) $v) <= 200 && count($keep) < 14) { $keep[$k] = $v; } }
    return [$title, implode(' · ', array_slice($place, 0, 4)), $y1, $y2 !== null && $y2 < 9000 ? $y2 : $y1, json_encode($keep, JSON_UNESCAPED_UNICODE)];
}

/**
 * Construit (par morceaux, $budget secondes au plus) l'index d'un jeu de données serveur installé.
 * → ['id', 'done' => bool, 'n' => lignes indexées, 'installed' => bool]
 */
function tc_data_build(PDO $pdo, string $id, float $budget = 2.5): array
{
    if (!function_exists('ld_sources')) { require_once __DIR__ . '/listes_donnees.php'; }
    $def = ld_sources()[$id] ?? null;
    $x = tc_data_pdo();
    if (!$def || !$x) { return ['id' => $id, 'done' => true, 'n' => 0, 'installed' => false]; }
    try { $pack = ($def['open'])(); } catch (Throwable $_) { $pack = null; }
    if (!$pack) { return ['id' => $id, 'done' => true, 'n' => 0, 'installed' => false]; }
    $sig = tc_data_sig($id, $pack);
    $s = $x->prepare('SELECT * FROM src WHERE id=?'); $s->execute([$id]); $st = $s->fetch() ?: null; $s->closeCursor();
    if (!$st || $st['sig'] !== $sig) {
        $x->prepare('DELETE FROM d WHERE src=?')->execute([$id]);
        $x->prepare('INSERT OR REPLACE INTO src(id, sig, pos, done, n) VALUES(?, ?, 0, 0, 0)')->execute([$id, $sig]);
        $st = ['pos' => 0, 'done' => 0, 'n' => 0];
    }
    if ((int) $st['done']) { return ['id' => $id, 'done' => true, 'n' => (int) $st['n'], 'installed' => true]; }
    $t0 = microtime(true); $pos = (int) $st['pos']; $n = (int) $st['n']; $done = false;
    $ins = $x->prepare('INSERT INTO d(src, title, place, y1, y2, row) VALUES(?, ?, ?, ?, ?, ?)');
    $x->exec('BEGIN IMMEDIATE');
    try {
        if (isset($def['sql'])) {
            // un seul curseur par appel (jamais OFFSET morceau après morceau : ce serait relire le début à chaque fois)
            $q = $pack->query('SELECT * FROM (' . $def['sql'] . ') t LIMIT -1 OFFSET ' . $pos);
            $done = true; $buf = [];
            $flush = static function () use (&$buf, $def, $pack, $pdo, $id, $ins, &$n): void {
                if (!$buf) { return; }
                if (isset($def['post']) && $id !== 'elections') { try { $buf = ($def['post'])($buf, $pack, $pdo); } catch (Throwable $_) {} }
                foreach ($buf as $r) { $ins->execute([$id, ...tc_data_row($def, $r)]); $n++; }
                $buf = [];
            };
            while (($r = $q->fetch(PDO::FETCH_ASSOC)) !== false) {
                $buf[] = $r; $pos++;
                if (count($buf) >= 2000) { $flush(); if (microtime(true) - $t0 > $budget) { $done = false; break; } }
            }
            $flush();
            $q->closeCursor();
        } elseif (isset($def['php'])) {
            foreach (ld_php_rows($pdo, $pack, $def) as $r) { $ins->execute([$id, ...tc_data_row($def, $r)]); $n++; }
            $done = true;
        } else { $done = true; } // une source qui fait sa requête elle-même : rien à indexer ici
        $x->prepare('UPDATE src SET pos=?, done=?, n=?, at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pos, $done ? 1 : 0, $n, $id]);
        $x->exec('COMMIT');
    } catch (Throwable $e) { try { $x->exec('ROLLBACK'); } catch (Throwable $_) {} error_log('[tout chercher] données ' . $id . ' : ' . $e->getMessage()); return ['id' => $id, 'done' => true, 'n' => $n, 'installed' => true, 'error' => true]; }
    return ['id' => $id, 'done' => $done, 'n' => $n, 'installed' => true];
}

/** les jeux de données serveur installés, et l'état de leur index : [id => 'ready' | 'pending'] */
function tc_data_state(PDO $pdo): array
{
    if (!function_exists('ld_sources')) { require_once __DIR__ . '/listes_donnees.php'; }
    $x = tc_data_pdo(); $out = [];
    $st = [];
    if ($x) { try { foreach ($x->query('SELECT id, sig, done FROM src')->fetchAll() as $r) { $st[$r['id']] = $r; } } catch (Throwable $_) {} }
    foreach (ld_sources() as $id => $def) {
        if (isset($def['query'])) { continue; }
        try { $pack = ($def['open'])(); } catch (Throwable $_) { $pack = null; }
        if (!$pack) { continue; }
        $r = $st[$id] ?? null;
        $out[$id] = $r && (int) $r['done'] && $r['sig'] === tc_data_sig($id, $pack) ? 'ready' : 'pending';
    }
    return $out;
}

/** POST tout_chercher_data_feed {id, sig, rows: [[titre, lieu, an1, an2, url]]} : l'index d'un jeu de données de la page (petites données chargées) */
function tc_data_feed(array $d): array
{
    $x = tc_data_pdo();
    $id = 'js:' . preg_replace('/[^a-z0-9_:-]/i', '', (string) ($d['id'] ?? ''));
    $sig = mb_substr((string) ($d['sig'] ?? ''), 0, 64);
    if (!$x || $id === 'js:') { return ['ok' => false]; }
    $rows = array_slice(is_array($d['rows'] ?? null) ? $d['rows'] : [], 0, 60000);
    $x->exec('BEGIN IMMEDIATE'); // (le verrou d'écriture tout de suite : deux envois à la fois attendent leur tour au lieu de « database is locked »)
    try {
        $x->prepare('DELETE FROM d WHERE src=?')->execute([$id]);
        $ins = $x->prepare('INSERT INTO d(src, title, place, y1, y2, row) VALUES(?, ?, ?, ?, ?, ?)');
        $n = 0;
        foreach ($rows as $i => $r) {
            if (!is_array($r)) { continue; }
            $t = mb_substr(trim((string) ($r[0] ?? '')), 0, 200); if ($t === '') { continue; }
            $y1 = is_numeric($r[2] ?? null) ? (int) $r[2] : null; $y2 = is_numeric($r[3] ?? null) ? (int) $r[3] : $y1;
            $ins->execute([$id, $t, mb_substr(trim((string) ($r[1] ?? '')), 0, 200), $y1, $y2, json_encode(['i' => (int) $i, 'url' => mb_substr((string) ($r[4] ?? ''), 0, 300)], JSON_UNESCAPED_UNICODE)]);
            $n++;
        }
        $x->prepare('INSERT OR REPLACE INTO src(id, sig, pos, done, n) VALUES(?, ?, 0, 1, ?)')->execute([$id, $sig, $n]);
        $x->exec('COMMIT');
    } catch (Throwable $e) { try { $x->exec('ROLLBACK'); } catch (Throwable $_) {} throw $e; }
    return ['ok' => true, 'id' => $id, 'n' => $n];
}

/** les signatures des jeux de la page déjà indexés : [id => sig] */
function tc_data_fed(): array
{
    $x = tc_data_pdo(); if (!$x) { return []; }
    try { return $x->query("SELECT substr(id, 4) AS id, sig FROM src WHERE id LIKE 'js:%' AND done=1")->fetchAll(PDO::FETCH_KEY_PAIR); } catch (Throwable $_) { return []; }
}
