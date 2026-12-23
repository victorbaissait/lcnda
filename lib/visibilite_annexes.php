<?php
declare(strict_types=1);
/**
 * 🔒 Ce qui est RATTACHÉ à un élément caché (suite de lib/visibilite.php : posé par vis_shadow() et vis_shadow_for()).
 *
 * private_events_shadow(), vis_shadow_elements() et vis_guests_shadow() cachent l'élément lui-même et ses liens directs (notes, médias
 * et sources liés). L'app a aussi des centaines de tables annexes — transcription d'un document, noms cités, voyages, recensements,
 * parcelles, dépouillements, créations, courriers… — dont chaque ligne porte le n° de l'événement, de l'image, du lieu, de la source, de
 * l'enquête ou de la personne (event_id, media_id, place_id…). Le temps de la requête, une vue temporaire du même nom enlève ces
 * lignes de chacune : un nouveau module qui nomme ses colonnes comme les autres est couvert sans rien écrire de plus.
 *  - la règle suit le nom de la colonne (VIS_ANNEX_COLS), un couple « sorte + n° » (VIS_ANNEX_PAIRS), ou la ligne d'une autre table
 *    annexe déjà cachée (VIS_ANNEX_PARENTS : les versions d'une transcription cachée…) ; VIS_ANNEX_EXTRA et VIS_ANNEX_NOT : les exceptions ;
 *  - un lieu confidentiel : son adresse et son point précis partent aussi des événements et des recensements qui s'y passent, qui
 *    restent, sans lieu ; de même le nom et l'adresse d'une personne cachée citée en second (détenteur d'un objet, nourrice) : VIS_ANNEX_BLANK.
 * Rien n'est écrit dans la base. Une lecture qui crée un index ou une colonne vise la vraie table (LcndaDb, lib/bootstrap.php).
 */

/** colonne => sorte de l'élément dont la ligne dépend */
const VIS_ANNEX_COLS = [
    'event_id' => 'event', 'linked_event_id' => 'event',
    'media_id' => 'media', 'base_media_id' => 'media',
    'place_id' => 'place', 'commune_place_id' => 'place', 'parish_place_id' => 'place',
    'source_id' => 'source', 'source_record_id' => 'source',
    'investigation_id' => 'investigation', 'ctx_investigation_id' => 'investigation',
    'board_id' => 'board', 'album_id' => 'album', 'inquiry_id' => 'inquiry',
    'person_id' => 'person', 'root_person_id' => 'person', 'related_person_id' => 'person', 'writer_person_id' => 'person', 'recipient_person_id' => 'person',
    'from_person_id' => 'person', 'to_person_id' => 'person', 'ctx_person_id' => 'person',
];
/** la colonne « sorte » => la colonne « n° » qui va avec */
const VIS_ANNEX_PAIRS = [['entity_type', 'entity_id'], ['owner_type', 'owner_id'], ['ref_kind', 'ref_id'], ['kind', 'ref_id'], ['scope', 'ref_id'], ['target_type', 'target_id'],
    ['target_kind', 'target_id'], ['kind', 'target_id'], ['a_type', 'a_id'], ['b_type', 'b_id'], ['to_type', 'to_id'], ['dst_kind', 'dst_id'], ['link_kind', 'link_id'], ['for_kind', 'for_id']];
/** les mots écrits dans ces colonnes */
const VIS_ANNEX_WORDS = ['person' => ['person', 'people'], 'event' => ['event'], 'media' => ['media', 'medium', 'image', 'photo', 'document'], 'place' => ['place'], 'source' => ['source'],
    'family' => ['family'], 'investigation' => ['investigation'], 'board' => ['board'], 'list' => ['list', 'custom_list', 'mylist'], 'album' => ['album', 'photo_album'], 'inquiry' => ['inquiry', 'photo_inquiry']];
/** des colonnes dont le nom ne suffit pas (null : le même nom y parle d'autre chose) */
const VIS_ANNEX_EXTRA = ['custom_list_rows' => ['list_id' => 'list'], 'custom_list_records' => ['list_id' => 'list'], 'name_origin_choices' => ['child_id' => 'person', 'source_id' => 'person'],
    'link_strength' => ['child_id' => 'person', 'parent_id' => 'person'], 'person_relations' => ['other_id' => 'person'], 'proof_cases' => ['related_id' => 'person'], 'image_dup_merges' => ['keep_id' => 'media'],
    'sn_pheno_dates' => ['event_id' => null]];
/** une condition SQL propre à une table : sorte => ce qui fait partir la ligne */
const VIS_ANNEX_SQL = [
    'custom_list_rows' => ['person' => "(row_key LIKE 'p:%' AND CAST(substr(row_key,3) AS INTEGER) IN (SELECT id FROM temp.vis_hid_person))", 'event' => "(row_key LIKE 'e:%' AND CAST(substr(row_key,3) AS INTEGER) IN (SELECT id FROM temp.vis_hid_event))"],
    // un foyer recensé dont toutes les personnes reliées sont cachées
    'census_records' => ['person' => "(id IN (SELECT census_id FROM main.census_members WHERE person_id IN (SELECT id FROM temp.vis_hid_person)) AND id NOT IN (SELECT census_id FROM main.census_members WHERE person_id IS NOT NULL AND person_id NOT IN (SELECT id FROM temp.vis_hid_person)))"],
    // la position GPS d'une photo prise dans un lieu confidentiel
    'photo_media_geo' => ['place' => '(media_id IN (SELECT id FROM main.media WHERE place_id IN (SELECT id FROM temp.vis_hid_place)))'],
    'photo_map_items' => ['place' => '(media_id IN (SELECT id FROM main.media WHERE place_id IN (SELECT id FROM temp.vis_hid_place)))'],
    'dismissed_issues' => ['person' => "EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid('[' || people || ']') THEN '[' || people || ']' ELSE '[]' END) j WHERE CAST(j.value AS INTEGER) IN (SELECT id FROM temp.vis_hid_person))"],
];
/** jamais touchées ici : les tables de base (leurs vues sont dans lib/visibilite.php et lib/heritage_tools.php) */
const VIS_ANNEX_NOT = ['persons', 'families', 'family_children', 'events', 'event_witnesses', 'name_variants', 'media', 'media_links', 'source_links', 'sources', 'notes', 'places', 'event_types',
    'surname_groups', 'element_visibility', 'custom_lists'];
/** table annexe => les colonnes qui portent son n° ailleurs : une ligne cachée cache aussi celles-là ('table.colonne' : dans cette table seulement) */
const VIS_ANNEX_PARENTS = [
    'archive_digest_entries' => ['archive_digest_id'], 'investigation_items' => ['investigation_item_id', 'inv_item_id'], 'investigation_media' => ['investigation_media_id'],
    'investigation_negatives' => ['negative_id'], 'hypotheses' => ['hypothesis_id'], 'hypothesis_options' => ['option_id'],
    'act_transcriptions' => ['act_transcription_versions.act_id', 'act_transcription_deleted.act_id', 'act_tx_comments.act_id', 'act_tx_reviews.act_id', 'atelier_fts_state.act_id', 'sp2_beasts.act_id'],
    'audio_regions' => ['audio_region_links.region_id'], 'family_objects' => ['object_id'], 'family_memories' => ['memory_id'], 'probate_inventories' => ['inventory_id'],
    'succession_acts' => ['succession_people.act_id', 'succession_goods.act_id'], 'proof_cases' => ['proof_items.case_id'], 'items' => ['item_people.item_id', 'item_rows.item_id', 'item_links.from_id', 'person_profiles.item_id'],
    'houses' => ['house_id'], 'sites' => ['site_people.site_id', 'site_registers.site_id', 'site_events.site_id'], 'track_sites' => ['animal_observations.site_id', 'track_counts.site_id', 'animal_groups.site_id'],
    'cadastre_parcels' => ['parcel_id'], 'cousinades' => ['cousinade_id'], 'dna_kits' => ['kit_id'], 'dna_matches' => ['match_id'], 'photo_maps' => ['photo_map_items.map_id'], 'courriers' => ['courrier_id'],
    'family_reviews' => ['review_id'], 'i2a_threads' => ['i2a_msgs.thread_id'], 'photo_inquiry_zooms' => ['zoom_id'],
];
/** la ligne reste, sans ce qui dit où est un lieu confidentiel, ou qui est une personne cachée : table => [colonne du n°, sorte, colonnes vidées] */
const VIS_ANNEX_BLANK = ['events' => ['place_id', 'place', ['address' => "''", 'precise_lat' => 'NULL', 'precise_lon' => 'NULL', 'former_place_name' => "''", 'former_country' => "''"]],
    'census_records' => ['place_id', 'place', ['address' => "''", 'precise_lat' => 'NULL', 'precise_lon' => 'NULL']],
    // la photo d'une marque ou d'une observation d'animal : la ligne reste, sans la photo
    'animal_marks' => ['media_id', 'media', ['media_id' => 'NULL']], 'animal_observations' => ['media_id', 'media', ['media_id' => 'NULL']],
    'family_objects' => ['holder_person_id', 'person', ['holder_text' => "''", 'location_text' => "''"]],
    'child_placements' => ['nurse_person_id', 'person', ['nurse_name' => "''"]]];
/** une lecture suit leur ordre d'écriture (rowid), qu'une vue n'a pas : il est donné comme une colonne */
const VIS_ANNEX_ROWID = ['archive_digest_sought'];
const VIS_ANNEX_PLAN_VERSION = 1;

/** Les n° cachés d'une sorte, dans temp.vis_hid_<sorte> (une table temporaire de cette connexion). Renvoie s'il y en a. */
function vis_hid_fill(PDO $pdo, string $name, string $select): bool
{
    $pdo->exec("CREATE TEMP TABLE IF NOT EXISTS vis_hid_$name (id INTEGER PRIMARY KEY)");
    $pdo->exec("INSERT OR IGNORE INTO temp.vis_hid_$name(id) SELECT id FROM ($select) WHERE id IS NOT NULL");
    return (bool) $pdo->query("SELECT 1 FROM temp.vis_hid_$name LIMIT 1")->fetchColumn();
}

/** Les vues et tables temporaires déjà posées : nom => ['type', 'sql'] */
function vis_temp_objects(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query("SELECT name, type, sql FROM temp.sqlite_master WHERE type IN ('table','view')")->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(string) $r['name']] = $r; }
    return $out;
}

/** La requête d'une vue temporaire déjà posée (pour l'envelopper dans une autre) */
function vis_view_select(array $view): string
{
    $o = preg_replace('/^\s*CREATE\s+(TEMP\s+|TEMPORARY\s+)?VIEW\s+("?[\w]+"?\s+)AS\s+/is', '', (string) $view['sql']);
    if ($o === null || $o === (string) $view['sql']) { throw new RuntimeException('vue ' . $view['name'] . ' illisible'); }
    return $o;
}

/** Garde seulement les lignes de $t qui répondent à $where (ou les colonnes $cols) : une vue du même nom, par-dessus celle déjà là. */
function vis_put_view(PDO $pdo, array $temp, string $t, string $where, string $cols = '*'): void
{
    $q = '"' . str_replace('"', '""', $t) . '"';
    if (isset($temp[$t]) && $temp[$t]['type'] === 'table') { if ($where !== '1') { $pdo->exec("DELETE FROM temp.$q WHERE NOT ($where)"); } return; } // ⚖️ une copie filtrée (succ_shadow_filter)
    $from = "main.$q";
    if (isset($temp[$t])) { $from = '(' . vis_view_select($temp[$t]) . ')'; $pdo->exec("DROP VIEW temp.$q"); }
    $pdo->exec("CREATE TEMP VIEW $q AS SELECT $cols FROM $from WHERE $where");
}

/**
 * Les tables annexes et leurs colonnes utiles : table => [colonne => true]. Lire la forme de 600 tables prend quelques dizaines de
 * millisecondes : gardé dans DATA_DIR/cache tant que la structure de la base ne change pas (PRAGMA schema_version). Des noms de
 * tables et de colonnes seulement : aucune donnée.
 */
function vis_annex_plan(PDO $pdo): array
{
    $names = array_fill_keys(array_merge(array_keys(VIS_ANNEX_COLS), ...array_map('array_values', VIS_ANNEX_PAIRS)), true) + ['id' => true];
    foreach (VIS_ANNEX_EXTRA as $cols) { $names += array_fill_keys(array_keys($cols), true); }
    foreach (VIS_ANNEX_PARENTS as $cols) { foreach ($cols as $c) { $names[($d = strpos($c, '.')) === false ? $c : substr($c, $d + 1)] = true; } }
    $sig = md5(json_encode([VIS_ANNEX_PLAN_VERSION, array_keys($names), (int) $pdo->query('PRAGMA main.schema_version')->fetchColumn(), defined('DB_PATH') ? DB_PATH : '']));
    $file = defined('DATA_DIR') ? DATA_DIR . '/cache/vis-annexes.json' : null;
    if ($file !== null && is_file($file)) {
        $c = json_decode((string) @file_get_contents($file), true);
        if (is_array($c) && ($c['sig'] ?? '') === $sig && is_array($c['plan'] ?? null) && $c['plan']) { return $c['plan']; }
    }
    $plan = [];
    // (une table virtuelle — l'index plein texte — ne se remplace pas par une vue : elle est lue par n°, à travers les tables cachées)
    foreach ($pdo->query("SELECT m.name AS t, c.name AS c FROM main.sqlite_master m, pragma_table_info(m.name, 'main') c WHERE m.type='table' AND substr(m.name,1,7)<>'sqlite_' AND m.sql NOT LIKE 'CREATE VIRTUAL%'")->fetchAll(PDO::FETCH_NUM) as [$t, $c]) {
        if (isset($names[$c])) { $plan[(string) $t][(string) $c] = true; }
    }
    $plan = array_diff_key($plan, array_fill_keys(VIS_ANNEX_NOT, true));
    if ($file !== null && (is_dir(dirname($file)) || @mkdir(dirname($file), 0775, true))) {
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (@file_put_contents($tmp, (string) json_encode(['sig' => $sig, 'plan' => $plan])) !== false) { @rename($tmp, $file); } else { @unlink($tmp); }
    }
    return $plan;
}

/** 🔐 ✉️ Les images de vis_never_media() : ni dans media, ni dans media_links (les autres tables : vis_annex_shadow, juste après) */
function vis_never_shadow(PDO $pdo): bool
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (isset($done[$k])) { return $done[$k]; }
    try {
        $ids = array_keys(vis_never_media($pdo));
        if (!$ids || !vis_table_exists($pdo, 'media')) { return $done[$k] = true; }
        foreach (array_chunk($ids, 400) as $c) { vis_hid_fill($pdo, 'never', 'SELECT column1 AS id FROM (VALUES (' . implode('),(', $c) . '))'); }
        vis_hid_fill($pdo, 'media', 'SELECT id FROM temp.vis_hid_never');
        $temp = vis_temp_objects($pdo);
        foreach (['media' => 'id', 'media_links' => 'media_id'] as $t => $c) { if (vis_table_exists($pdo, $t)) { vis_put_view($pdo, $temp, $t, "$c NOT IN (SELECT id FROM temp.vis_hid_never)"); } }
        return $done[$k] = true;
    } catch (Throwable $e) {
        error_log('LCNDA : photos d’un dossier 🔐 ou d’une lettre scellée non retirées : ' . $e->getMessage());
        return $done[$k] = false;
    }
}

/** Les n° cachés de chaque sorte pour cette requête : les sortes où il y en a. À appeler quand les vues des tables de base sont posées. */
function vis_annex_hidden(PDO $pdo): array
{
    $temp = vis_temp_objects($pdo);
    $has = static fn(string $t): bool => vis_table_exists($pdo, $t);
    $on = [];
    $vis = vis_has_table($pdo);
    $V = 'main.' . VIS_TABLE;
    $flag = static fn(string $kind): string => $vis ? "SELECT entity_id AS id FROM $V WHERE entity_type='$kind' AND confidential=1" : 'SELECT NULL AS id WHERE 0';
    $pers = isset($temp['vis_hid_person']); // 👀 réglage du propriétaire (vis_guests_shadow)
    if ($pers) {
        $on['person'] = (bool) $pdo->query('SELECT 1 FROM temp.vis_hid_person LIMIT 1')->fetchColumn();
        $on['family'] = $has('families') && vis_hid_fill($pdo, 'family', 'SELECT id FROM main.families WHERE partner1_id IN (SELECT id FROM temp.vis_hid_person) OR partner2_id IN (SELECT id FROM temp.vis_hid_person)');
    }
    $priv = $has('events') && vis_has_col($pdo, 'events', 'is_private') ? 'is_private=1' : '0';
    if ($has('events')) { $on['event'] = vis_hid_fill($pdo, 'event', "SELECT id FROM main.events WHERE $priv" . ($pers ? ' OR person_id IN (SELECT id FROM temp.vis_hid_person) OR family_id IN (SELECT id FROM temp.vis_hid_family)' : '')); }
    $on['place'] = $has('places') && vis_hid_fill($pdo, 'place', $flag('place'));
    $on['list'] = $has('custom_lists') && vis_hid_fill($pdo, 'list', $flag('list'));
    $on['investigation'] = $has('investigations') && vis_hid_fill($pdo, 'investigation', $flag('investigation')
        . ($has('investigation_conf') ? ' UNION ALL SELECT investigation_id FROM main.investigation_conf WHERE conf=1' : '')
        . ($pers && vis_has_col($pdo, 'investigations', 'person_id') ? ' UNION ALL SELECT id FROM main.investigations WHERE person_id IN (SELECT id FROM temp.vis_hid_person)' : ''));
    foreach (['album' => 'photo_albums', 'inquiry' => 'photo_inquiries'] as $k => $t) { $on[$k] = $has($t) && vis_has_col($pdo, $t, 'is_private') && vis_hid_fill($pdo, $k, "SELECT id FROM main.$t WHERE is_private=1"); }
    // une source, une image : celles que leur vue (déjà posée) ne montre plus, cherchées parmi ce qui est marqué ou joint à un élément caché
    $out = static function (string $link) use (&$on): string { // par référence : la source est ajoutée à la liste juste après
        $o = [];
        foreach (['person', 'family', 'event', 'source'] as $k) { if (!empty($on[$k])) { $o[] = "($link.entity_type='$k' AND $link.entity_id IN (SELECT id FROM temp.vis_hid_$k))"; } }
        return $o ? implode(' OR ', $o) : '0';
    };
    if (isset($temp['sources'])) {
        $on['source'] = vis_hid_fill($pdo, 'source', $flag('source') . ($has('source_links') && vis_has_col($pdo, 'source_links', 'source_record_id')
            ? " UNION ALL SELECT l.source_record_id FROM main.source_links l WHERE ({$out('l')}) AND NOT EXISTS (SELECT 1 FROM sources s WHERE s.id=l.source_record_id)" : ''));
    }
    if (isset($temp['media'])) {
        $on['media'] = vis_hid_fill($pdo, 'media', 'SELECT c.id FROM (' . ($vis ? "SELECT entity_id AS id FROM $V WHERE entity_type='media' AND (confidential=1 OR masked=1)" : 'SELECT NULL AS id WHERE 0')
            . ($has('media_links') ? " UNION SELECT l.media_id FROM main.media_links l WHERE {$out('l')}" : '')
            . (!empty($on['place']) && vis_has_col($pdo, 'media', 'place_id') ? ' UNION SELECT id FROM main.media WHERE place_id IN (SELECT id FROM temp.vis_hid_place)' : '')
            . ($pers && vis_has_col($pdo, 'persons', 'portrait_media_id') ? ' UNION SELECT portrait_media_id FROM main.persons WHERE portrait_media_id IS NOT NULL AND id IN (SELECT id FROM temp.vis_hid_person)' : '')
            . ') c WHERE NOT EXISTS (SELECT 1 FROM media m WHERE m.id=c.id)');
    }
    // un tableau : marqué, ou attaché à un élément caché
    if ($has('boards')) {
        $own = [];
        if (vis_has_col($pdo, 'boards', 'owner_type')) { foreach (VIS_ANNEX_WORDS as $k => $words) { if (!empty($on[$k])) { $own[] = "(owner_type IN ('" . implode("','", $words) . "') AND owner_id IN (SELECT id FROM temp.vis_hid_$k))"; } } }
        $on['board'] = vis_hid_fill($pdo, 'board', $flag('board') . ($own ? ' UNION ALL SELECT id FROM main.boards WHERE ' . implode(' OR ', $own) : ''));
    }
    return array_keys(array_filter($on));
}

/** Pose les vues des tables annexes. false : le masquage a échoué (la requête doit être refusée). Une fois par connexion. */
function vis_annex_shadow(PDO $pdo): bool
{
    static $done = [];
    $k = spl_object_id($pdo);
    if (isset($done[$k])) { return $done[$k]; }
    try {
        $kinds = array_fill_keys(vis_annex_hidden($pdo), true);
        if (!$kinds) { return $done[$k] = true; } // rien de caché
        $temp = vis_temp_objects($pdo);
        $plan = vis_annex_plan($pdo);
        $in = static fn(string $col, string $kind): string => "COALESCE($col,0) IN (SELECT id FROM temp.vis_hid_$kind)";
        $drop = []; // table => ce qui fait partir une ligne
        foreach ($plan as $t => $cols) {
            foreach ((VIS_ANNEX_EXTRA[$t] ?? []) + VIS_ANNEX_COLS as $c => $kind) {
                if ($kind === null || !isset($cols[$c], $kinds[$kind]) || $c === (VIS_ANNEX_BLANK[$t][0] ?? '')) { continue; }
                $drop[$t][] = $in("\"$c\"", $kind);
            }
            foreach (VIS_ANNEX_SQL[$t] ?? [] as $kind => $sql) { if (isset($kinds[$kind]) && ($kind !== 'place' || vis_has_col($pdo, 'media', 'place_id'))) { $drop[$t][] = $sql; } }
            foreach (VIS_ANNEX_PAIRS as [$tc, $ic]) {
                if (!isset($cols[$tc], $cols[$ic])) { continue; }
                foreach (VIS_ANNEX_WORDS as $kind => $words) { if (isset($kinds[$kind])) { $drop[$t][] = "(COALESCE(\"$tc\",'') IN ('" . implode("','", $words) . "') AND " . $in("\"$ic\"", $kind) . ')'; } }
            }
        }
        // l'élément lui-même quand sa table n'a pas de vue ailleurs : tableau attaché, enquête, album, enquête photo
        foreach (['boards' => 'board', 'investigations' => 'investigation', 'photo_albums' => 'album', 'photo_inquiries' => 'inquiry'] as $t => $kind) { if (isset($kinds[$kind], $plan[$t]['id'])) { $drop[$t][] = $in('id', $kind); } }
        // les lignes d'une ligne cachée (deux passes : les options d'une hypothèse, puis leurs preuves)
        for ($pass = 0; $pass < 2; $pass++) {
            foreach (VIS_ANNEX_PARENTS as $p => $children) {
                if (empty($drop[$p]) || !isset($plan[$p]['id'])) { continue; }
                $kids = [];
                foreach ($children as $c) {
                    $d = strpos($c, '.');
                    if ($d !== false) { if (isset($plan[substr($c, 0, $d)][substr($c, $d + 1)])) { $kids[] = [substr($c, 0, $d), substr($c, $d + 1)]; } continue; }
                    foreach ($plan as $t => $cols) { if (isset($cols[$c]) && $t !== $p) { $kids[] = [$t, $c]; } }
                }
                if (!$kids || !vis_hid_fill($pdo, "p_$p", "SELECT id FROM main.\"$p\" WHERE " . implode(' OR ', $drop[$p]))) { continue; }
                foreach ($kids as [$t, $c]) { $cond = $in("\"$c\"", "p_$p"); if (!in_array($cond, $drop[$t] ?? [], true)) { $drop[$t][] = $cond; } }
            }
        }
        // 📜 le journal des modifications, sans les lignes d'un élément caché (un export y écrit : LcndaDb vise alors la vraie table)
        if (!vis_kiosk() && !property_exists($pdo, 'masked')) { unset($drop['change_log']); }
        elseif (isset($plan['change_log'])) {
            foreach (array_keys($drop) as $t) {
                if (!isset($plan[$t]['id']) || $t === 'change_log') { continue; }
                $one = $t === 'archive_digest_entries' ? 'archive_digest' : ($t === 'census_records' ? 'census' : ($t === 'hypotheses' ? 'hypothesis' : (str_ends_with($t, 'ies') ? substr($t, 0, -3) . 'y' : (str_ends_with($t, 's') ? substr($t, 0, -1) : $t))));
                $drop['change_log'][] = "(entity_type='$one' AND COALESCE(entity_id,0) IN (SELECT id FROM main.\"$t\" WHERE " . implode(' OR ', $drop[$t]) . '))';
            }
        }
        foreach ($drop as $t => $conds) { vis_put_view($pdo, $temp, $t, 'NOT (' . implode(' OR ', array_unique($conds)) . ')', in_array($t, VIS_ANNEX_ROWID, true) ? '*, rowid AS rowid' : '*'); }
        $temp = vis_temp_objects($pdo);
        foreach (VIS_ANNEX_BLANK as $t => [$ref, $kind, $blank]) {
            if (!isset($kinds[$kind]) || !vis_has_col($pdo, $t, $ref)) { continue; }
            $names = array_column($pdo->query("PRAGMA main.table_info(\"$t\")")->fetchAll(PDO::FETCH_ASSOC), 'name');
            $hid = $in("\"$ref\"", $kind);
            if (isset($temp[$t]) && $temp[$t]['type'] === 'table') { // ⚖️ une copie filtrée
                $set = []; foreach (array_intersect_key($blank, array_flip($names)) as $c => $v) { $set[] = "\"$c\"=$v"; }
                if ($set) { $pdo->exec("UPDATE temp.\"$t\" SET " . implode(', ', $set) . " WHERE $hid"); }
                continue;
            }
            vis_put_view($pdo, $temp, $t, '1', implode(', ', array_map(static fn($c) => isset($blank[$c]) ? "CASE WHEN $hid THEN {$blank[$c]} ELSE \"$c\" END AS \"$c\"" : "\"$c\"", $names)));
        }
        if (property_exists($pdo, 'masked')) { foreach (vis_temp_objects($pdo) as $t => $o) { if ($o['type'] === 'view') { $pdo->masked[$t] = true; } } }
        return $done[$k] = true;
    } catch (Throwable $e) {
        error_log('LCNDA : lignes rattachées à un élément confidentiel non retirées : ' . $e->getMessage());
        return $done[$k] = false;
    }
}
