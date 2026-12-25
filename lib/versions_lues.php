<?php
declare(strict_types=1);

/* 🔁 Le même projet ouvert dans deux fenêtres (maison, film, montage, dessin, diagramme…).
 * Chaque lecture et chaque enregistrement rendent la « version lue » (rev) ; la page la renvoie (base_rev). Si le projet
 * a changé entre-temps : rien n'est écrit, réponse 409 avec l'heure. « Remplacer » (force) garde d'abord la version écrasée
 * comme un projet à part, dans la même liste. Sans base_rev (ancienne page, création), rien ne change. */

/** table → colonnes qui disent le contenu ; la première est le nom (sauf livret : pas de colonne de nom) */
const VL_TABLES = [
    'houses' => ['name', 'period', 'data_json'], 'anim_projects' => ['title', 'data'], 'montage_projects' => ['name', 'data_json'],
    'retouch_projects' => ['name', 'data_json'], 'vector_docs' => ['name', 'doc_json'], 'diagrams' => ['name', 'kind', 'spec_json'],
    'audio_projects' => ['name', 'data_json', 'work_file'], 'slideshows' => ['name', 'data_json'],
    'topic_sheets' => ['title', 'subtitle', 'icon', 'color', 'data_json'], 'family_booklets' => ['data_json'],
    'pdf_projects' => ['name', 'data_json'], 'scan_tool_projects' => ['name', 'doc_json'], 'tool_docs' => ['name', 'data_json'],
    'custom_maps' => ['name', 'description', 'def_json'], 'layout_documents' => ['name', 'data_json'],
    'boards' => ['title', 'data_json'], 'workbooks' => ['name', 'data_json'], 'text_documents' => ['name', 'data_json'],
    'websites' => ['name', 'data_json', 'info_json'], // son contrôle est dans save_website (« rev ») ; ici, la copie de la version remplacée
];
/** les lignes liées à recopier avec la version gardée : table → [table liée, colonne] */
const VL_LIES = ['diagrams' => [['diagram_links', 'diagram_id']], 'family_booklets' => [['family_booklet_people', 'booklet_id']]];

function vl_row(PDO $pdo, string $table, int $id): ?array
{
    if ($id <= 0 || !isset(VL_TABLES[$table])) { return null; }
    $s = $pdo->prepare("SELECT * FROM $table WHERE id=?"); $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}

/** la version lue d'un projet ('' s'il n'existe pas) */
function vl_rev(PDO $pdo, string $table, int $id): string
{
    $r = vl_row($pdo, $table, $id);
    if (!$r) { return ''; }
    $cols = VL_TABLES[$table];
    if ($table === 'diagrams' && $r['kind'] === 'cartelibre') { $cols = ['name', 'kind']; } // ses cartes ont déjà leur propre question (lib/cartes_separees.php)
    return content_rev(implode("\x1f", array_map(static fn($c) => (string) ($r[$c] ?? ''), $cols)));
}

/** les images reliées à recopier aussi : table → sorte de collection (family_collection_media) */
const VL_IMAGES = ['topic_sheets' => 'topic_sheet', 'family_booklets' => 'family_booklet'];

/** la version écrasée, gardée comme un projet à part : son nom */
function vl_keep(PDO $pdo, string $table, int $id): string
{
    $r = vl_row($pdo, $table, $id);
    if (!$r) { return ''; }
    unset($r['id']);
    $col = VL_TABLES[$table][0];
    $name = '';
    if ($col === 'name' || $col === 'title') {
        $name = i18n_t('{name} (version remplacée)', ['name' => (string) $r[$col]]);
        $r[$col] = $name;
    }
    $cols = array_keys($r);
    $pdo->prepare("INSERT INTO $table(" . implode(',', $cols) . ') VALUES(' . implode(',', array_fill(0, count($cols), '?')) . ')')->execute(array_values($r));
    $new = (int) $pdo->lastInsertId();
    foreach (VL_LIES[$table] ?? [] as [$lie, $fk]) {
        if (!db_table_exists($pdo, $lie)) { continue; }
        $names = array_values(array_diff(array_column($pdo->query("PRAGMA table_info($lie)")->fetchAll(PDO::FETCH_ASSOC), 'name'), ['id', $fk]));
        $list = implode(',', $names);
        $pdo->prepare("INSERT OR IGNORE INTO $lie($fk,$list) SELECT ?,$list FROM $lie WHERE $fk=?")->execute([$new, $id]);
    }
    if (isset(VL_IMAGES[$table]) && db_table_exists($pdo, 'family_collection_media')) {
        $names = array_values(array_diff(array_column($pdo->query('PRAGMA table_info(family_collection_media)')->fetchAll(PDO::FETCH_ASSOC), 'name'), ['id', 'collection_id']));
        $list = implode(',', $names);
        $pdo->prepare("INSERT OR IGNORE INTO family_collection_media(collection_id,$list) SELECT ?,$list FROM family_collection_media WHERE collection_type=? AND collection_id=?")->execute([$new, VL_IMAGES[$table], $id]);
    }
    return $name;
}

/** pour les éditeurs qui posaient déjà la question (leur version lue : le contenu seul) : avant d'écrire.
 *  Retient l'heure pour le message (refus) ; avec « Remplacer », garde la version écrasée et rend son nom. */
function vl_avant(PDO $pdo, string $table, int $id, string $base, bool $force): string
{
    if ($id <= 0 || $base === '') { return ''; }
    $r = vl_row($pdo, $table, $id);
    if (!$r) { return ''; }
    $GLOBALS['vl_at'] = (string) ($r['updated_at'] ?? '');
    return $force && content_rev((string) $r['data_json']) !== $base ? vl_keep($pdo, $table, $id) : '';
}

/** à appeler AVANT d'écrire. Rend le nom de la version gardée ('' si rien à garder) ; arrête tout (409) si la version a changé. */
function vl_check(PDO $pdo, string $table, int $id, array $data): string
{
    $base = $data['base_rev'] ?? '';
    $GLOBALS['vl_avant'] = ''; // un envoi sans version lue (renommer depuis une liste) : « avant → après » pour la page
    if ($id > 0 && $base === '') { $GLOBALS['vl_avant'] = vl_rev($pdo, $table, $id); }
    if ($id <= 0 || !is_string($base) || $base === '') { return ''; }
    $now = vl_rev($pdo, $table, $id);
    if ($now === '' || $now === $base) { return ''; }
    if (!empty($data['force'])) { return vl_keep($pdo, $table, $id); }
    $r = vl_row($pdo, $table, $id);
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    json_response(['error' => i18n_t('Ce projet a été enregistré dans une autre fenêtre : rien n’est écrit ici.'), 'conflict' => true, 'at' => (string) ($r['updated_at'] ?? '')], 409);
}
