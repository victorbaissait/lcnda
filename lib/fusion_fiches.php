<?php
declare(strict_types=1);

/**
 * 🔀 Fusions (deux fiches, deux familles du même couple : api.php ; deux sources : lib/sources_gestion.php ; deux photos : lib/image_prints.php) : rien de ce qui disparaît ne se perd.
 *
 *  - ff_move_refs : tout ce qui désigne l'élément passe sur celui qu'on garde, dans toutes les tables, même créées plus tard : clés étrangères,
 *    person_id et *_person_id, quelques noms à part (FF_COLUMNS), liens « sorte + numéro », listes et outils qui rangent « p:12 » ou « person / 12 ».
 *    Une ligne qui ferait doublon (même étiquette, même voyage…) complète d'abord celle qu'on garde, puis s'en va. Tout est noté : ff_put_back remet ;
 *  - ff_fill_card : la fiche gardée prend ce qu'elle n'a pas (métier, portrait, nationalité, dossier militaire…), jamais l'inverse ; elle
 *    reste confidentielle, personne n° 1 ou en favori si l'une des deux l'était ;
 *  - ff_keep_texts : deux textes différents au même endroit (deux biographies…) : celui de la fiche qui part devient une note de la fiche gardée.
 * Essai : tests/test-audit-5.js
 */

/** sorte => sa table, et les noms de colonne qui la désignent même sans clé étrangère */
const FF_KINDS = ['person' => ['persons', '/^(person_id|[a-z0-9_]+_person_id|ancestor_id|ancestor2_id|deceased_id)$/'], 'family' => ['families', '/^(family_id|[a-z0-9_]+_family_id)$/'],
    'media' => ['media', '/^(media_id|[a-z0-9_]+_media_id|media_a|media_b)$/'],
    'source' => ['sources', '/^source_record_id$/']]; // (« source_id » sans clé étrangère est le n° du fichier d'origine : jamais touché)
/** Colonnes qui désignent une personne sous un nom à part. */
const FF_COLUMNS = ['name_origin_choices' => ['child_id', 'source_id'], 'animal_profiles' => ['ringer_id'], 'animal_observations' => ['observer_id'], 'track_counts' => ['observer_id'], 'animal_health' => ['carer_id']];
/** Numéros rangés dans un mot : table => [colonne, texte avant le numéro, condition] */
const FF_KEYS = ['person' => ['custom_list_rows' => ['row_key', 'p:', ''], 'tool_links' => ['src_key', '', "src_kind='person'"]], 'family' => [], 'source' => ['tool_links' => ['src_key', '', "src_kind='source'"]], 'media' => ['tool_links' => ['src_key', '', "src_kind='media'"]]];
/** Le même élément sous un autre nom de sorte (le dossier militaire porte le n° de la personne…) : sorte => [[table, colonne du n°, colonne de la sorte, noms]] */
const FF_ALIASES = ['person' => [['media_links', 'entity_id', 'entity_type', ['military']], ['fcm_posts', 'target_id', 'target_kind', ['fiche', 'recit']]], 'media' => [['fcm_posts', 'target_id', 'target_kind', ['transcription']]]];

function ff_q(string $name): string { return '"' . str_replace('"', '""', $name) . '"'; }

/** [[table, colonne, colonne de la sorte|null]] : tout ce qui désigne un élément de cette sorte. Les journaux et les ↶ gardent l'histoire telle quelle. */
function ff_refs(PDO $pdo, string $kind): array
{
    [$root, $names] = FF_KINDS[$kind]; $out = [];
    foreach ($pdo->query("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(PDO::FETCH_ASSOC) as $t) {
        $table = (string) $t['name'];
        if ($table === $root || str_starts_with($table, 'person_search') || stripos((string) $t['sql'], 'VIRTUAL TABLE') !== false) { continue; }
        $cols = array_map(static fn($c) => (string) $c['name'], $pdo->query('PRAGMA table_info(' . ff_q($table) . ')')->fetchAll(PDO::FETCH_ASSOC));
        $seen = []; $other = []; // $other : la colonne désigne autre chose (investigation_media_id : une photo d'enquête, pas une photo)
        foreach ($pdo->query('PRAGMA foreign_key_list(' . ff_q($table) . ')')->fetchAll(PDO::FETCH_ASSOC) as $fk) { if ($fk['table'] === $root) { $seen[(string) $fk['from']] = true; } else { $other[(string) $fk['from']] = true; } }
        if (!preg_match('/(^|_)(log|undo|trash)$|^sync_/', $table)) {
            foreach ($cols as $c) { if ((preg_match($names, $c) && !isset($other[$c])) || ($kind === 'person' && in_array($c, FF_COLUMNS[$table] ?? [], true))) { $seen[$c] = true; } }
            foreach ($cols as $c) {
                if (preg_match('/^(.+)_(?:type|kind)$/', $c, $m)) { $id = [$m[1] . '_id']; } elseif ($c === 'kind') { $id = ['ref_id', 'target_id']; } else { continue; }
                foreach ($id as $i) { if (in_array($i, $cols, true) && !isset($seen[$i])) { $out[] = [$table, $i, $c]; } }
            }
        }
        foreach (array_keys($seen) as $c) { $out[] = [$table, $c, null]; }
    }
    return $out;
}

/** Une valeur qui ne dit rien : vide, ou celle qu'a toute ligne neuve (« unknown », 0…). */
function ff_empty(mixed $v, ?string $default): bool
{
    if ($v === null || $v === '' || $v === '{}' || $v === '[]') { return true; }
    return $default !== null && trim($default, "'\"") === (string) $v;
}

/**
 * Tout ce qui désigne $from passe sur $to ($skip : les tables que l'appelant traite lui-même). Rend
 * ['moved' => [[table, colonne, rowid]], 'gone' => [[table, ligne]], 'filled' => [[table, rowid, valeurs d'avant]], 'texts' => [[table, colonne, texte]]] :
 * « texts », ce qui ne tenait pas (deux textes au même endroit) ; le reste sert à ff_put_back.
 */
function ff_move_refs(PDO $pdo, string $kind, int $to, int $from, array $skip = []): array
{
    $done = ['moved' => [], 'gone' => [], 'filled' => [], 'texts' => []];
    $jobs = [];
    foreach (ff_refs($pdo, $kind) as [$table, $col, $type]) { $jobs[] = [$table, $col, $type !== null ? ' AND ' . ff_q($type) . '=' . $pdo->quote($kind) : '', $to, $from]; }
    foreach (FF_KEYS[$kind] as $table => [$col, $head, $cond]) {
        if ($pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($table))->fetchColumn()) { $jobs[] = [$table, $col, $cond !== '' ? ' AND ' . $cond : '', $head . $to, $head . $from]; }
    }
    foreach (FF_ALIASES[$kind] ?? [] as [$table, $col, $type, $names]) {
        if ($pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($table))->fetchColumn()) { $jobs[] = [$table, $col, ' AND ' . ff_q($type) . ' IN (' . implode(',', array_map(static fn($x) => $pdo->quote($x), $names)) . ')', $to, $from]; }
    }
    foreach ($jobs as [$table, $col, $and, $new, $old]) {
        if (in_array($table, $skip, true)) { continue; }
        $q = ff_q($table); $c = ff_q($col); $o = is_int($old) ? (string) $old : $pdo->quote($old); $n = is_int($new) ? (string) $new : $pdo->quote($new);
        try { $rows = $pdo->query("SELECT rowid AS ff_rowid, * FROM {$q} WHERE {$c}={$o}{$and}")->fetchAll(PDO::FETCH_ASSOC); }
        catch (Throwable) { $pdo->exec("UPDATE OR IGNORE {$q} SET {$c}={$n} WHERE {$c}={$o}{$and}"); $pdo->exec("DELETE FROM {$q} WHERE {$c}={$o}{$and}"); continue; } // table sans rowid : de simples compteurs
        if (!$rows) { continue; }
        $info = $pdo->query("PRAGMA table_info({$q})")->fetchAll(PDO::FETCH_ASSOC);
        $keys = [array_column(array_filter($info, static fn($x) => (int) $x['pk'] > 0), 'name')];
        foreach ($pdo->query("PRAGMA index_list({$q})")->fetchAll(PDO::FETCH_ASSOC) as $ix) {
            if ($ix['unique']) { $keys[] = array_column($pdo->query('PRAGMA index_info(' . ff_q((string) $ix['name']) . ')')->fetchAll(PDO::FETCH_ASSOC), 'name'); }
        }
        $keys = array_filter($keys, static fn($k) => in_array($col, $k, true));
        $alias = count($keys) && array_column(array_filter($info, static fn($x) => (int) $x['pk'] > 0 && strtoupper((string) $x['type']) === 'INTEGER'), 'name') === [$col]; // la colonne est elle-même le n° de ligne
        foreach ($rows as $row) {
            $rid = (int) $row['ff_rowid']; unset($row['ff_rowid']);
            if ($pdo->exec("UPDATE OR IGNORE {$q} SET {$c}={$n} WHERE rowid={$rid}")) { $done['moved'][] = [$table, $col, $alias ? $to : $rid]; continue; }
            // l'élément gardé a déjà la même ligne : elle prend ce qui lui manque, et le doublon s'en va
            foreach ($keys as $key) {
                $st = $pdo->prepare("SELECT rowid AS ff_rowid, * FROM {$q} WHERE " . implode(' AND ', array_map(static fn($k) => ff_q($k) . ' IS ?', $key)));
                $st->execute(array_map(static fn($k) => $k === $col ? $new : $row[$k], $key)); $mine = $st->fetch(PDO::FETCH_ASSOC);
                if (!$mine) { continue; }
                $set = [];
                foreach ($info as $x) {
                    $f = (string) $x['name'];
                    if (in_array($f, $key, true) || (int) $x['pk'] > 0 || preg_match('/_id$|_at$/', $f) || ff_empty($row[$f], $x['dflt_value'])) { continue; }
                    if (ff_empty($mine[$f], $x['dflt_value'])) { $set[$f] = $row[$f]; } elseif ((string) $mine[$f] !== (string) $row[$f]) { $done['texts'][] = [$table, $f, (string) $row[$f]]; }
                }
                if ($set) {
                    $pdo->prepare("UPDATE {$q} SET " . implode(',', array_map(static fn($f) => ff_q($f) . '=?', array_keys($set))) . ' WHERE rowid=' . (int) $mine['ff_rowid'])->execute(array_values($set));
                    $done['filled'][] = [$table, (int) $mine['ff_rowid'], array_intersect_key($mine, $set)];
                }
                break;
            }
            $pdo->exec("DELETE FROM {$q} WHERE rowid={$rid}"); $done['gone'][] = [$table, $row];
        }
    }
    return $done;
}

/** ↶ : remet ce que ff_move_refs a déplacé (l'élément $from existe de nouveau). */
function ff_put_back(PDO $pdo, array $done, int $to, int $from, string $kind): void
{
    $name = static fn(mixed $x) => preg_match('/^[a-z_][a-z0-9_]*$/', (string) $x) ? ff_q((string) $x) : throw new RuntimeException('Copie illisible.');
    foreach ($done['moved'] ?? [] as [$t, $c, $rid]) {
        $head = (FF_KEYS[$kind][$t] ?? [null])[0] === $c ? FF_KEYS[$kind][$t][1] : null;
        $pdo->prepare('UPDATE ' . $name($t) . ' SET ' . $name($c) . '=? WHERE rowid=? AND ' . $name($c) . '=?')->execute([$head === null ? $from : $head . $from, (int) $rid, $head === null ? $to : $head . $to]);
    }
    foreach ($done['filled'] ?? [] as [$t, $rid, $old]) { if ($old) { $pdo->prepare('UPDATE ' . $name($t) . ' SET ' . implode(',', array_map(static fn($f) => $name($f) . '=?', array_keys($old))) . ' WHERE rowid=?')->execute([...array_values($old), (int) $rid]); } }
    foreach ($done['gone'] ?? [] as [$t, $row]) { $pdo->prepare('INSERT OR IGNORE INTO ' . $name($t) . '(' . implode(',', array_map($name, array_keys($row))) . ') VALUES(' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row)); }
}

/** Les champs de la fiche elle-même. Rend les textes différents que la comparaison des deux fiches ne montre pas : [['persons', colonne, texte]]. */
function ff_fill_card(PDO $pdo, int $target, int $source): array
{
    $get = static fn(int $id) => $pdo->query('SELECT * FROM persons WHERE id=' . $id)->fetch(PDO::FETCH_ASSOC) ?: [];
    $a = $get($target); $b = $get($source); $set = []; $texts = [];
    if (!$a || !$b) { return []; }
    $shown = ['first_name', 'middle_name', 'last_name', 'gender', 'occupation']; // choisis à l'écran (« ↔ Comparer »)
    foreach ($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC) as $x) {
        $c = (string) $x['name'];
        if (in_array($c, ['id', 'kind', 'is_locked', 'outside_genealogy', 'created_at', 'updated_at'], true) || ff_empty($b[$c], $x['dflt_value'])) { continue; }
        if ($c === 'military_data') {
            $ma = json_decode((string) $a[$c], true); $mb = json_decode((string) $b[$c], true);
            if (is_array($ma) && is_array($mb)) {
                foreach ($mb as $k => $v) { if (!isset($ma[$k]) || $ma[$k] === '' || $ma[$k] === []) { $ma[$k] = $v; } elseif ($ma[$k] !== $v && is_scalar($v) && (string) $v !== '') { $texts[] = ['persons', $c, $k . ' : ' . $v]; } }
                $set[$c] = json_encode($ma, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); continue;
            }
        }
        if (ff_empty($a[$c], $x['dflt_value'])) { $set[$c] = $b[$c]; }
        elseif ((string) $a[$c] !== (string) $b[$c] && !in_array($c, $shown, true) && stripos((string) $x['type'], 'INT') === false) { $texts[] = ['persons', $c, (string) $b[$c]]; }
    }
    if ((int) $a['outside_genealogy'] === 1 && (int) $b['outside_genealogy'] === 0) { $set['outside_genealogy'] = 0; }
    $set['updated_at'] = $pdo->query('SELECT CURRENT_TIMESTAMP')->fetchColumn();
    $pdo->prepare('UPDATE persons SET ' . implode(',', array_map(static fn($c) => ff_q($c) . '=?', array_keys($set))) . ' WHERE id=?')->execute([...array_values($set), $target]);
    return $texts;
}

/** Ce qui ne tenait pas sur la fiche gardée (deux biographies, deux nationalités…) : une note de cette fiche, écrite une fois. */
function ff_keep_texts(PDO $pdo, int $target, string $name, array $texts): void
{
    $labels = ['prefix' => 'Particule', 'suffix' => 'Suffixe', 'height_text' => 'Taille', 'physical_description' => 'Description physique', 'eye_color' => 'Yeux', 'skin_color' => 'Peau',
        'nationality' => 'Nationalité', 'ethnicity' => 'Origine', 'reference_number' => 'Référence', 'familysearch_id' => 'FamilySearch', 'wikidata_id' => 'Wikidata', 'military_data' => 'Dossier militaire',
        'living_status' => 'Statut', 'artist_discipline' => 'Discipline', 'text' => 'Biographie', 'note' => 'Note', 'notes' => 'Notes', 'reason' => 'Raison', 'nom_de_guerre' => 'Nom de guerre', 'network' => 'Réseau',
        'movement' => 'Mouvement', 'rank' => 'Grade', 'fate' => 'Sort', 'joined' => 'Entrée en résistance', 'left_date' => 'Jusqu’à', 'recognition' => 'Reconnaissance, décorations', 'file_ref' => 'Référence du dossier',
        'relation' => 'Lien', 'naturalization_date' => 'Naturalisation', 'naturalization_place' => 'Naturalisation', 'naturalization_text' => 'Naturalisation', 'role_label' => 'Rôle'];
    $lines = [];
    foreach ($texts as [$table, $col, $text]) {
        $text = trim($text);
        if ($text === '' || !isset($labels[$col])) { continue; }
        if ($col === 'living_status') { $text = i18n_t(['living' => 'Vivant', 'deceased' => 'Décédé'][$text] ?? 'Inconnu'); }
        $lines[] = i18n_t($labels[$col]) . ' : ' . $text;
    }
    if (!$lines) { return; }
    $pdo->prepare("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',?,?,?)")->execute([$target, i18n_t('Gardé de la fiche fusionnée « {name} »', ['name' => $name]), implode("\n\n", array_unique($lines))]);
}
