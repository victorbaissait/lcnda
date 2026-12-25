<?php
declare(strict_types=1);

/**
 * ↶ Annuler une fusion de deux fiches (api.php merge_people, restore_change).
 *
 * Pendant la fusion, des déclencheurs TEMPORAIRES (cette connexion seulement, retirés juste après) notent chaque ligne ajoutée,
 * modifiée ou supprimée, dans TOUTES les tables, même créées plus tard : rien n'est à déclarer quand l'app grandit.
 * Le résultat (avant / après de chaque ligne) est gardé dans la table merge_undo.
 *
 * Annuler remet l'état d'avant, avec les mêmes numéros, sans jamais effacer ce qui a été fait ensuite :
 *  - une ligne ajoutée par la fusion est retirée seulement si elle n'a pas changé ;
 *  - une valeur changée par la fusion revient seulement si elle est encore celle de la fusion ;
 *  - une ligne supprimée depuis par la personne qui utilise l'app n'est pas recréée ;
 *  - ce qui a été ajouté depuis n'est pas dans la liste : il reste.
 * Tout ce qui est gardé tel quel est dit (« kept »). Essai : tests/test-choix-fusion.js
 */

/** les tables qu'on ne note pas : le journal, cette copie, et les caches refaits tout seuls (recherche, jetons de calcul) */
function fa_skip(string $table): bool
{
    return (bool) preg_match('/^(sqlite_|change_log$|merge_undo$|data_gen$|tc_|person_search|fa_)/', $table);
}

function fa_q(string $name): string { return '"' . str_replace('"', '""', $name) . '"'; }

/** [table => ['cols' => [...], 'key' => [colonnes de clé, table sans n° de ligne]]] */
function fa_tables(PDO $pdo): array
{
    $all = $pdo->query("SELECT name, sql FROM sqlite_master WHERE type='table'")->fetchAll(PDO::FETCH_ASSOC);
    $virtual = [];
    foreach ($all as $t) { if (stripos((string) $t['sql'], 'CREATE VIRTUAL TABLE') === 0) { $virtual[] = (string) $t['name']; } }
    $out = [];
    foreach ($all as $t) {
        $name = (string) $t['name'];
        if (fa_skip($name) || in_array($name, $virtual, true)) { continue; }
        foreach ($virtual as $v) { if (preg_match('/^' . preg_quote($v, '/') . '_(data|idx|content|docsize|config|segments|segdir|stat|node|rowid|parent)$/', $name)) { continue 2; } }
        $info = $pdo->query('PRAGMA table_info(' . fa_q($name) . ')')->fetchAll(PDO::FETCH_ASSOC);
        $key = [];
        if (preg_match('/WITHOUT\s+ROWID/i', (string) $t['sql'])) {
            $pk = array_filter($info, static fn($c) => (int) $c['pk'] > 0); usort($pk, static fn($a, $b) => (int) $a['pk'] <=> (int) $b['pk']);
            $key = array_map(static fn($c) => (string) $c['name'], $pk);
        }
        $out[$name] = ['cols' => array_map(static fn($c) => (string) $c['name'], $info), 'key' => $key];
    }
    return $out;
}

/** une valeur écrite en texte, sans rien perdre : « i12 », « r1.5 », « t<hex> », « b<hex> », « n » (vide) */
function fa_enc_sql(string $x): string
{
    return "CASE typeof({$x}) WHEN 'null' THEN 'n' WHEN 'integer' THEN 'i'||{$x} WHEN 'real' THEN 'r'||quote({$x}) WHEN 'blob' THEN 'b'||hex({$x}) ELSE 't'||hex({$x}) END";
}
function fa_dec(string $v): array // [valeur, type PDO, SQL]
{
    $r = substr($v, 1);
    return match ($v[0]) {
        'i' => [$r, PDO::PARAM_STR, 'CAST(? AS INTEGER)'],
        'r' => [$r, PDO::PARAM_STR, 'CAST(? AS REAL)'],
        't' => [(string) hex2bin($r), PDO::PARAM_STR, '?'],
        'b' => [(string) hex2bin($r), PDO::PARAM_LOB, 'CAST(? AS BLOB)'],
        default => [null, PDO::PARAM_NULL, '?'],
    };
}

/** une ligne entière (OLD ou NEW) en JSON, par paquets (SQLite limite le nombre de valeurs d'une fonction) */
function fa_row_sql(array $cols, string $prefix): string
{
    $packs = array_map(static fn($p) => 'json_array(' . implode(',', array_map(static fn($c) => fa_enc_sql($prefix . fa_q($c)), $p)) . ')', array_chunk($cols, 90));
    return 'json_array(' . implode(',', $packs) . ')';
}

/** les liens déjà cassés (base ancienne ou abîmée) : « table:ligne:lien » */
function fa_orphans(PDO $pdo): array
{
    return array_map(static fn($b) => $b['table'] . ':' . $b['rowid'] . ':' . $b['fkid'], $pdo->query('PRAGMA foreign_key_check')->fetchAll(PDO::FETCH_ASSOC));
}

/** commence à noter. Rend ce qu'il faut à fa_capture_end() */
function fa_capture_start(PDO $pdo): array
{
    $tables = fa_tables($pdo);
    $recursive = (int) $pdo->query('PRAGMA recursive_triggers')->fetchColumn();
    $pdo->exec('PRAGMA recursive_triggers=ON'); // un « INSERT OR REPLACE » note aussi la ligne qu'il remplace
    $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS fa_j (seq INTEGER PRIMARY KEY, tbl TEXT, op TEXT, k_old TEXT, k_new TEXT, old TEXT, new TEXT)'); // (jamais retirée : une lecture encore ouverte l'interdirait)
    $pdo->exec('DELETE FROM temp.fa_j');
    $triggers = []; $n = 0;
    foreach ($tables as $table => $d) {
        $k = static fn(string $p) => $d['key'] ? 'json_array(' . implode(',', array_map(static fn($c) => fa_enc_sql($p . fa_q($c)), $d['key'])) . ')' : "{$p}rowid";
        $lit = "'" . str_replace("'", "''", $table) . "'";
        foreach (['INSERT' => ["NULL", $k('NEW.'), 'NULL', fa_row_sql($d['cols'], 'NEW.')], 'UPDATE' => [$k('OLD.'), $k('NEW.'), fa_row_sql($d['cols'], 'OLD.'), fa_row_sql($d['cols'], 'NEW.')],
            'DELETE' => [$k('OLD.'), 'NULL', fa_row_sql($d['cols'], 'OLD.'), 'NULL']] as $op => $v) {
            $name = 'fa_tr_' . (++$n);
            $pdo->exec("CREATE TEMP TRIGGER {$name} AFTER {$op} ON main." . fa_q($table) . " BEGIN INSERT INTO fa_j(tbl,op,k_old,k_new,old,new) VALUES({$lit},'{$op[0]}',{$v[0]},{$v[1]},{$v[2]},{$v[3]}); END");
            $triggers[] = $name;
        }
    }
    return ['tables' => $tables, 'triggers' => $triggers, 'recursive' => $recursive, 'orphans' => fa_orphans($pdo)];
}

/** une ligne notée (les paquets remis à plat) */
function fa_flat(?string $json): ?array
{
    if ($json === null) { return null; }
    return array_merge(...json_decode($json, true));
}

/** arrête de noter et rend ce qui a changé : ['cols' => [table => [...]], 'key' => [...], 'rows' => [[table, clé, avant|null, après|null]]] */
function fa_capture_end(PDO $pdo, array $cap): array
{
    foreach ($cap['triggers'] as $name) { $pdo->exec("DROP TRIGGER IF EXISTS temp.{$name}"); }
    $pdo->exec('PRAGMA recursive_triggers=' . $cap['recursive']);
    $state = []; // "table clé actuelle" => [table, clé, avant, après]
    $q = $pdo->query('SELECT tbl,op,k_old,k_new,old,new FROM temp.fa_j ORDER BY seq');
    while ($e = $q->fetch(PDO::FETCH_ASSOC)) {
        $t = (string) $e['tbl']; $old = $e['k_old'] === null ? null : $t . "\0" . $e['k_old']; $new = $e['k_new'] === null ? null : $t . "\0" . $e['k_new'];
        $row = $old !== null && isset($state[$old]) ? $state[$old] : [$t, null, fa_flat($e['old']), null];
        if ($old !== null) { unset($state[$old]); }
        elseif ($new !== null && isset($state[$new]) && $state[$new][3] === null) { $row = $state[$new]; } // supprimée puis remise au même numéro
        $row[3] = fa_flat($e['new']);
        $at = $new ?? $old; $row[1] = $e['k_new'] ?? $e['k_old'];
        if (isset($state[$at])) { $state[$at . "\0" . ($extra = ($extra ?? 0) + 1)] = $state[$at]; } // ce qui portait ce numéro avant reste noté à part
        $state[$at] = $row;
    }
    $q->closeCursor();
    $pdo->exec('DELETE FROM temp.fa_j');
    $rows = []; $cols = []; $key = [];
    foreach ($state as $row) {
        if ($row[2] === $row[3]) { continue; }
        $t = $row[0]; $cols[$t] = $cap['tables'][$t]['cols']; if ($cap['tables'][$t]['key']) { $key[$t] = $cap['tables'][$t]['key']; }
        $rows[] = $row;
    }
    // une table créée pendant la fusion : toutes ses lignes viennent de la fusion
    foreach (fa_tables($pdo) as $t => $d) {
        if (isset($cap['tables'][$t])) { continue; }
        if ($d['key']) { continue; }
        foreach ($pdo->query('SELECT rowid AS k, ' . fa_row_sql($d['cols'], '') . ' AS v FROM ' . fa_q($t))->fetchAll(PDO::FETCH_ASSOC) as $r) { $cols[$t] = $d['cols']; $rows[] = [$t, (string) $r['k'], null, fa_flat($r['v'])]; }
    }
    return ['cols' => $cols, 'key' => $key, 'rows' => $rows, 'orphans' => $cap['orphans']];
}

/** garde la copie ; rend son numéro */
function fa_save(PDO $pdo, int $target, int $source, array $data): int
{
    $pdo->exec('CREATE TABLE IF NOT EXISTS merge_undo (id INTEGER PRIMARY KEY AUTOINCREMENT, target_id INTEGER NOT NULL, source_id INTEGER NOT NULL, data BLOB NOT NULL, undone_at TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)');
    $s = $pdo->prepare('INSERT INTO merge_undo(target_id,source_id,data) VALUES(?,?,?)');
    $s->bindValue(1, $target, PDO::PARAM_INT); $s->bindValue(2, $source, PDO::PARAM_INT);
    $s->bindValue(3, (string) gzencode((string) json_encode($data, JSON_UNESCAPED_UNICODE), 6), PDO::PARAM_LOB);
    $s->execute();
    return (int) $pdo->lastInsertId();
}

/** ['state' => available|blocked|none, 'reason' => ''] pour l'historique */
function fa_state(PDO $pdo, int $mergeId): array
{
    if (!$mergeId || !db_table_exists($pdo, 'merge_undo')) { return ['state' => 'none', 'reason' => '']; }
    $s = $pdo->prepare('SELECT target_id, source_id FROM merge_undo WHERE id=? AND undone_at IS NULL'); $s->execute([$mergeId]); $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$m) { return ['state' => 'none', 'reason' => '']; }
    $has = $pdo->prepare('SELECT 1 FROM persons WHERE id=?');
    $has->execute([(int) $m['target_id']]); if (!$has->fetchColumn()) { return ['state' => 'blocked', 'reason' => 'La fiche gardée n’existe plus : remets-la d’abord, puis annule la fusion.']; }
    $has->execute([(int) $m['source_id']]); if ($has->fetchColumn()) { return ['state' => 'blocked', 'reason' => 'Le numéro de la fiche retirée est déjà repris par une autre fiche.']; }
    return ['state' => 'available', 'reason' => ''];
}

/** le mot qui désigne une ligne, pour dire ce qui a été gardé */
function fa_word(string $table): string
{
    return ['persons' => 'fiche', 'events' => 'événement', 'notes' => 'note', 'families' => 'couple', 'family_children' => 'lien parent-enfant', 'name_variants' => 'autre nom',
        'media_links' => 'média relié', 'media' => 'média', 'source_links' => 'source reliée', 'label_links' => 'étiquette posée', 'person_folder_items' => 'dossier de personnes',
        'event_witnesses' => 'témoin', 'event_participants' => 'participant', 'investigations' => 'enquête'][$table] ?? 'autre élément';
}

/** Annule la fusion n° $mergeId. Rend ['target_id', 'source_id', 'kept' => [phrases]]. À appeler dans une transaction. */
function fa_undo(PDO $pdo, int $mergeId): array
{
    $st = fa_state($pdo, $mergeId);
    if ($st['state'] !== 'available') { throw new LcndaBadInput($st['reason'] ?: 'Cette fusion est déjà annulée.'); }
    $s = $pdo->prepare('SELECT * FROM merge_undo WHERE id=?'); $s->execute([$mergeId]); $m = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $blob = is_resource($m['data']) ? stream_get_contents($m['data']) : $m['data'];
    $data = json_decode((string) gzdecode((string) $blob), true);
    if (!is_array($data)) { throw new LcndaBadInput('La copie gardée de cette fusion est illisible.'); }
    $pdo->exec('PRAGMA defer_foreign_keys=ON'); // les liens sont vérifiés à la fin, quand tout est revenu
    $tables = fa_tables($pdo);
    $gone = []; $changed = []; $kept = [];
    $skipBad = array_flip([...($data['orphans'] ?? []), ...fa_orphans($pdo)]); // ce qui était déjà cassé reste tel quel
    $rowSql = static fn(array $cols) => fa_row_sql($cols, '');
    // la ligne d'aujourd'hui, par sa clé
    $where = static function (string $t, string $k) use ($data): array {
        if (empty($data['key'][$t])) { return ['rowid=CAST(? AS INTEGER)', [[$k, PDO::PARAM_STR]]]; }
        $parts = []; $vals = [];
        foreach (json_decode($k, true) as $i => $v) { [$x, $type, $sql] = fa_dec($v); $parts[] = fa_q($data['key'][$t][$i]) . ' IS ' . $sql; $vals[] = [$x, $type]; }
        return [implode(' AND ', $parts), $vals];
    };
    $run = static function (string $sql, array $vals) use ($pdo): PDOStatement {
        $q = $pdo->prepare($sql);
        foreach ($vals as $i => [$v, $type]) { $q->bindValue($i + 1, $v, $type); }
        $q->execute();
        return $q;
    };
    $current = static function (string $t, array $cols, string $k) use ($where, $run, $rowSql): ?array {
        [$w, $vals] = $where($t, $k);
        $q = $run('SELECT ' . $rowSql($cols) . ' FROM ' . fa_q($t) . " WHERE {$w}", $vals); $v = $q->fetchColumn(); $q->closeCursor();
        return $v === false ? null : fa_flat((string) $v);
    };
    // 0 = lignes ajoutées par la fusion (à retirer), 1 = modifiées, 2 = supprimées (à remettre)
    $groups = [[], [], []];
    foreach ($data['rows'] as $r) { $groups[$r[2] === null ? 0 : ($r[3] === null ? 2 : 1)][] = $r; }
    foreach ($groups as $phase => $list) {
        foreach ($list as [$t, $k, $before, $after]) {
            if (!isset($tables[$t])) { continue; }
            $all = $data['cols'][$t];
            $cols = array_values(array_intersect($all, $tables[$t]['cols'])); // une colonne disparue depuis est laissée
            $pick = static fn(?array $row) => $row === null ? null : array_values(array_intersect_key(array_combine($all, $row), array_flip($cols)));
            $before = $pick($before); $after = $pick($after);
            $word = fa_word($t);
            if ($phase === 0) {
                $now = $current($t, $cols, $k);
                if ($now === null) { continue; }
                $diff = false;
                foreach ($cols as $i => $c) { if ($now[$i] !== $after[$i] && !preg_match('/_at$|^position$/', $c)) { $diff = true; } }
                if ($diff) { $changed[$word] = ($changed[$word] ?? 0) + 1; continue; }
                [$w, $vals] = $where($t, $k); $run('DELETE FROM ' . fa_q($t) . " WHERE {$w}", $vals);
                continue;
            }
            if ($phase === 1) {
                $now = $current($t, $cols, $k);
                if ($now === null) { $gone[$word] = ($gone[$word] ?? 0) + 1; continue; }
                $set = []; $vals = []; $touched = false;
                foreach ($cols as $i => $c) {
                    if ($before[$i] === $after[$i] || $now[$i] === $before[$i]) { continue; }
                    if ($now[$i] !== $after[$i]) { if (!preg_match('/_at$/', $c)) { $touched = true; } continue; }
                    [$v, $type, $sql] = fa_dec($before[$i]); $set[] = fa_q($c) . '=' . $sql; $vals[] = [$v, $type];
                }
                if ($touched) { $changed[$word] = ($changed[$word] ?? 0) + 1; }
                if (!$set) { continue; }
                [$w, $wv] = $where($t, $k);
                try { $run('UPDATE ' . fa_q($t) . ' SET ' . implode(',', $set) . " WHERE {$w}", [...$vals, ...$wv]); }
                catch (PDOException) { $kept[$word] = ($kept[$word] ?? 0) + 1; }
                continue;
            }
            $now = $current($t, $cols, $k);
            if ($now === $before) { continue; }
            $insert = static function (array $names, array $values) use ($t, $run): void {
                $marks = []; $vals = [];
                foreach ($values as $v) { [$x, $type, $sql] = fa_dec($v); $marks[] = $sql; $vals[] = [$x, $type]; }
                $run('INSERT INTO ' . fa_q($t) . '(' . implode(',', array_map(static fn($c) => $c === 'rowid' ? 'rowid' : fa_q($c), $names)) . ') VALUES(' . implode(',', $marks) . ')', $vals);
            };
            $born = array_search('created_at', $cols, true);
            if ($now !== null && $born !== false && $now[$born] === $before[$born]) {
                // la même ligne, déjà remise à la main depuis : seuls ses rattachements reviennent comme avant, le reste est à toi
                $set = []; $vals = [];
                foreach ($cols as $i => $c) { if ($now[$i] !== $before[$i] && preg_match('/_id$/', $c)) { [$v, $type, $sql] = fa_dec($before[$i]); $set[] = fa_q($c) . '=' . $sql; $vals[] = [$v, $type]; } }
                if ($set) { [$w, $wv] = $where($t, $k); $run('UPDATE ' . fa_q($t) . ' SET ' . implode(',', $set) . " WHERE {$w}", [...$vals, ...$wv]); }
                continue;
            }
            $names = $cols; $values = $before;
            $info = $pdo->query('PRAGMA table_info(' . fa_q($t) . ')')->fetchAll(PDO::FETCH_ASSOC);
            $pk = array_values(array_filter($info, static fn($c) => (int) $c['pk'] > 0));
            $alias = count($pk) === 1 && strtoupper((string) $pk[0]['type']) === 'INTEGER' && empty($data['key'][$t]) ? (string) $pk[0]['name'] : '';
            if (empty($data['key'][$t])) {
                if ($now !== null) { // le numéro de ligne a été repris depuis : la ligne revient sous un autre
                    if ($alias !== '') { $i = array_search($alias, $names, true); array_splice($names, $i, 1); array_splice($values, $i, 1); }
                } elseif ($alias === '') { array_unshift($names, 'rowid'); array_unshift($values, 'i' . $k); }
            }
            try { $insert($names, $values); }
            catch (PDOException) { $kept[$word] = ($kept[$word] ?? 0) + 1; }
        }
    }
    // un lien revenu vers quelque chose qui a été supprimé depuis : il repart comme si la suppression l'avait emporté
    for ($pass = 0; $pass < 5; $pass++) {
        $bad = $pdo->query('PRAGMA foreign_key_check')->fetchAll(PDO::FETCH_ASSOC);
        $ours = [];
        foreach ($data['rows'] as [$t, $k, $before]) { if ($before !== null && empty($data['key'][$t])) { $ours[$t . ':' . $k] = true; } }
        $n = 0;
        foreach ($bad as $b) {
            $t = (string) $b['table']; if (!isset($ours[$t . ':' . $b['rowid']]) || isset($skipBad[$t . ':' . $b['rowid'] . ':' . $b['fkid']])) { continue; }
            foreach ($pdo->query('PRAGMA foreign_key_list(' . fa_q($t) . ')')->fetchAll(PDO::FETCH_ASSOC) as $fk) {
                if ((int) $fk['id'] !== (int) $b['fkid']) { continue; }
                if (strtoupper((string) $fk['on_delete']) === 'SET NULL') { $pdo->exec('UPDATE ' . fa_q($t) . ' SET ' . fa_q((string) $fk['from']) . '=NULL WHERE rowid=' . (int) $b['rowid']); }
                else { $pdo->exec('DELETE FROM ' . fa_q($t) . ' WHERE rowid=' . (int) $b['rowid']); }
                $n++; $w = fa_word($t); $gone[$w] = ($gone[$w] ?? 0) + 1;
            }
        }
        if (!$n) { break; }
    }
    $pdo->prepare('UPDATE merge_undo SET undone_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$mergeId]);
    $say = [];
    foreach ($changed as $w => $n) { $say[] = i18n_t('{what} : changé depuis la fusion, gardé comme tu l’as laissé ({n})', ['what' => i18n_t($w), 'n' => $n]); }
    foreach ($gone as $w => $n) { $say[] = i18n_t('{what} : supprimé depuis la fusion, pas recréé ({n})', ['what' => i18n_t($w), 'n' => $n]); }
    foreach ($kept as $w => $n) { $say[] = i18n_t('{what} : impossible à remettre à côté de ce qui existe aujourd’hui ({n})', ['what' => i18n_t($w), 'n' => $n]); }
    return ['target_id' => (int) $m['target_id'], 'source_id' => (int) $m['source_id'], 'kept' => $say];
}
