<?php
declare(strict_types=1);

/**
 * 📊 Mes diagrammes (Graphiques → « Mes diagrammes » ; interface : assets/js/heritage-diagrams.js).
 * Un diagramme = un type (hémicycle, fer à cheval, frise des membres d'un groupe, barres, camembert…) et ses données
 * (saisies, collées d'un tableur, importées en CSV, ou prises dans l'app), rangées en JSON.
 * Il se rattache à des personnes, des enquêtes, des parties d'enquête et des projets de l'Atelier, et se montre
 * partout : widget, fiche, fiche d'une personne, enquête, Atelier, mise en page.
 * Tables créées à la première utilisation (sans changer le numéro de structure).
 */

const DIAGRAM_LINK_TYPES = ['person' => 'persons', 'investigation' => 'investigations', 'investigation_item' => 'investigation_items', 'atelier_project' => 'atelier_projects'];
const DIAGRAM_SPEC_MAX = 1500000; // octets de JSON

function diagrams_ensure(PDO $pdo): void
{
    static $done = false;
    if ($done) { return; }
    $pdo->exec("CREATE TABLE IF NOT EXISTS diagrams (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT '',
        spec_json TEXT NOT NULL DEFAULT '{}', position INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS diagram_links (diagram_id INTEGER NOT NULL, entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, PRIMARY KEY (diagram_id, entity_type, entity_id))");
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_diagram_links_e ON diagram_links(entity_type, entity_id)");
    // 📈 l'onglet Diagrammes (app-diagrammes-onglet.js) : ⭐ favori, 🗑 corbeille (30 jours), 🕘 ouvert récemment — migration douce des bases d'avant
    $cols = array_column($pdo->query("PRAGMA table_info(diagrams)")->fetchAll(PDO::FETCH_ASSOC), 'name');
    if (!in_array('favorite', $cols, true)) { $pdo->exec('ALTER TABLE diagrams ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0'); }
    if (!in_array('deleted_at', $cols, true)) { $pdo->exec('ALTER TABLE diagrams ADD COLUMN deleted_at TEXT'); }
    if (!in_array('opened_at', $cols, true)) { $pdo->exec('ALTER TABLE diagrams ADD COLUMN opened_at TEXT'); }
    $done = true;
}

const DIAGRAM_TRASH_DAYS = 30;

/** 🗑 la corbeille se vide toute seule : ce qui y est depuis plus de 30 jours part pour de bon (au chargement de la liste) */
function diagrams_purge_trash(PDO $pdo): int
{
    $ids = $pdo->query("SELECT id FROM diagrams WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-" . DIAGRAM_TRASH_DAYS . " days')")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($ids as $id) { diagram_erase($pdo, (int) $id); }
    return count($ids);
}

/** effacer pour de bon : le diagramme, ses liens, ses étiquettes */
function diagram_erase(PDO $pdo, int $id): void
{
    $pdo->prepare('DELETE FROM diagram_links WHERE diagram_id=?')->execute([$id]);
    $pdo->prepare('DELETE FROM diagrams WHERE id=?')->execute([$id]);
    if (function_exists('csep_erase_map')) { csep_erase_map($pdo, $id); } // 🗂 ses lignes rangées à part (lib/cartes_separees.php)
    if (function_exists('set_label_links')) { set_label_links($pdo, ['entity_type' => 'diagram', 'entity_id' => $id, 'label_ids' => []]); }
}

function diagram_ids_of(array $data): array
{
    $ids = is_array($data['ids'] ?? null) ? $data['ids'] : [$data['id'] ?? 0];
    return array_values(array_unique(array_filter(array_map('intval', array_slice($ids, 0, 2000)), static fn($x) => $x > 0)));
}

/** 🗑 mettre à la corbeille (rien n'est effacé ; « Remettre » ou ↶ Annuler le rend) */
function trash_diagrams(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $ids = diagram_ids_of($data); if (!$ids) { throw new RuntimeException('Diagramme introuvable.'); }
    $s = $pdo->prepare("UPDATE diagrams SET deleted_at=datetime('now') WHERE id=? AND deleted_at IS NULL");
    $done = [];
    foreach ($ids as $id) { $s->execute([$id]); if ($s->rowCount()) { $done[] = $id; } }
    if ($done) { log_change($pdo, 'meta', 0, 'delete', count($done) > 1 ? count($done) . ' diagrammes mis à la corbeille' : 'Diagramme mis à la corbeille'); }
    return ['ids' => $done];
}

function restore_diagrams(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $ids = diagram_ids_of($data);
    $s = $pdo->prepare('UPDATE diagrams SET deleted_at=NULL WHERE id=? AND deleted_at IS NOT NULL');
    $done = [];
    foreach ($ids as $id) { $s->execute([$id]); if ($s->rowCount()) { $done[] = $id; } }
    if ($done) { log_change($pdo, 'meta', 0, 'update', count($done) > 1 ? count($done) . ' diagrammes remis' : 'Diagramme remis de la corbeille'); }
    return ['ids' => $done];
}

/** vider la corbeille (ou seulement ids) : effacé pour de bon */
function empty_diagram_trash(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $ids = array_key_exists('ids', $data) ? diagram_ids_of($data) : array_map('intval', $pdo->query('SELECT id FROM diagrams WHERE deleted_at IS NOT NULL')->fetchAll(PDO::FETCH_COLUMN));
    $s = $pdo->prepare('SELECT 1 FROM diagrams WHERE id=? AND deleted_at IS NOT NULL');
    $done = [];
    foreach ($ids as $id) { $s->execute([$id]); if ($s->fetchColumn()) { diagram_erase($pdo, $id); $done[] = $id; } }
    if ($done) { log_change($pdo, 'meta', 0, 'delete', 'Corbeille des diagrammes vidée'); }
    return ['ids' => $done];
}

/** ⭐ favori, 🕘 ouvert (ne change pas la date de modification) */
function diagram_meta(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $ids = diagram_ids_of($data); if (!$ids) { throw new RuntimeException('Diagramme introuvable.'); }
    foreach ($ids as $id) {
        if (array_key_exists('favorite', $data)) { $pdo->prepare('UPDATE diagrams SET favorite=? WHERE id=?')->execute([!empty($data['favorite']) ? 1 : 0, $id]); }
        if (!empty($data['opened'])) { $pdo->prepare("UPDATE diagrams SET opened_at=datetime('now') WHERE id=? AND deleted_at IS NULL")->execute([$id]); }
    }
    return ['ids' => $ids];
}

function diagram_links_map(PDO $pdo, array $ids): array
{
    if (!$ids) { return []; }
    $in = implode(',', array_map('intval', $ids));
    $rows = $pdo->query("SELECT dl.diagram_id, dl.entity_type, dl.entity_id,
            CASE dl.entity_type WHEN 'person' THEN trim(COALESCE(p.first_name,'')||' '||COALESCE(p.last_name,''))
                WHEN 'investigation' THEN i.title WHEN 'investigation_item' THEN ii.title || ' — ' || COALESCE(i2.title,'')
                WHEN 'atelier_project' THEN ap.title END AS name, ii.investigation_id AS inv
        FROM diagram_links dl LEFT JOIN persons p ON dl.entity_type='person' AND p.id=dl.entity_id
        LEFT JOIN investigations i ON dl.entity_type='investigation' AND i.id=dl.entity_id
        LEFT JOIN investigation_items ii ON dl.entity_type='investigation_item' AND ii.id=dl.entity_id LEFT JOIN investigations i2 ON i2.id=ii.investigation_id
        LEFT JOIN atelier_projects ap ON dl.entity_type='atelier_project' AND ap.id=dl.entity_id
        WHERE dl.diagram_id IN ($in) ORDER BY dl.entity_type, name")->fetchAll();
    $out = [];
    foreach ($rows as $r) {
        if ($r['name'] === null) { continue; } // la fiche, l'enquête ou le projet n'existe plus
        $out[(int) $r['diagram_id']][] = ['type' => $r['entity_type'], 'id' => (int) $r['entity_id'], 'name' => (string) $r['name'], 'inv' => (int) ($r['inv'] ?? 0)];
    }
    return $out;
}

/**
 * 🔒 Un diagramme tel qu'il sort de l'app, ou tel que le voit un invité : une personne vivante ou une fiche confidentielle n'y est ni
 * nommée ni datée, quoi qu'ait dit « 👁 Montrer aussi les vivants (seulement chez toi) » quand il a été rempli : comme si ce réglage
 * était éteint (lib/diagram_genea.php). Une ligne qui parle d'elle (son n° de fiche, son nom) garde seulement sa place dans l'arbre ;
 * dans les réglages (titre, note…), son nom devient « Personne vivante ».
 */
function diagram_sans_vivants(PDO $pdo, array $spec): array
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (!isset($memo[$k])) {
        require_once __DIR__ . '/visibilite.php';
        $memo[$k] = [vis_guest_hidden_ids($pdo), array_map(static fn($n) => array_map('strval', array_keys($n)), vis_guest_names($pdo))]; // lus dans main.* : juste aussi derrière les vues qui cachent
    }
    [$hidden, $lists] = $memo[$k];
    if (!$hidden) { return $spec; }
    $text = static function (string $t) use ($lists): string { foreach (str_starts_with($t, 'data:') ? [] : $lists as $label => $names) { $t = noms_retirer($t, $names, $label); } return $t; };
    // le nom d'une personne sert aussi de repère entre deux lignes (« parent », « a → b ») : le même nom reçoit partout le même remplaçant
    $as = []; $count = [];
    $name = static function (string $t) use ($text, &$as, &$count): string {
        if (isset($as[$t])) { return $as[$t]; }
        $out = $text($t); if ($out === $t) { return $t; }
        $label = str_contains($out, 'Personne vivante') ? 'Personne vivante' : 'Fiche confidentielle';
        if (preg_match('/^[\p{P}\p{S}\p{N}\s]*$/u', str_replace([$label, ' n°'], '', $out))) { $n = $count[$label] = ($count[$label] ?? 0) + 1; $out = $n > 1 ? "$label ($n)" : $label; } // « Zoé DURAND (1985) » : l'année part avec le nom
        return $as[$t] = $out;
    };
    $place = array_flip(explode(' ', 'sosa gen key pkey parent up link id pid pa pb cid mid ida idb ids ids0 ids1 a b from to mother father child kin degree sex gender kind roles role color root weight living priv'));
    $soft = array_flip(explode(' ', 'note notes source detail text comment desc')); // un nom cité là : retiré, la ligne parle d'autre chose
    $row = static function (array $r) use ($hidden, $text, $name, $place, $soft): array {
        $hit = !empty($r['living']) && preg_match('/^(1|oui|yes|x|vrai|true|vivante?)$/i', (string) (is_scalar($r['living']) ? $r['living'] : '')) ? 'living' : '';
        foreach (['pid', 'person_id', 'cid', 'mid'] as $f) { $id = is_scalar($r[$f] ?? null) ? (int) $r[$f] : 0; if ($id > 0 && isset($hidden[$id])) { $hit = $hidden[$id]; } }
        $out = $r; $cite = false;
        foreach ($r as $f => $v) {
            if (is_array($v)) { array_walk_recursive($v, static function (&$x) use ($text): void { if (is_string($x)) { $x = $text($x); } }); $out[$f] = $v; }
            elseif (is_string($v) && $v !== '') { $out[$f] = isset($soft[$f]) ? $text($v) : $name($v); if ($out[$f] !== $v && !isset($soft[$f]) && !in_array($f, ['parent', 'pkey', 'up', 'link'], true)) { $cite = true; } }
        }
        if ($hit === '' && !$cite) { return $out; }
        foreach ($out as $f => $v) {
            if (isset($place[$f]) || $v !== $r[$f]) { continue; }
            $out[$f] = $hit !== '' && in_array($f, ['name', 'person', 'who', 'label'], true) && $v !== '' ? ($hit === 'private' ? 'Fiche confidentielle' : 'Personne vivante') : (is_array($v) ? [] : '');
        }
        return $out;
    };
    foreach ($spec as $k => $v) {
        if (is_string($v)) { $spec[$k] = in_array($k, ['kind'], true) ? $v : $text($v); continue; }
        if (!is_array($v)) { continue; }
        if (array_is_list($v)) { foreach ($v as $i => $r) { $spec[$k][$i] = is_array($r) ? (array_is_list($r) ? array_map(static fn($x) => is_string($x) ? $name($x) : $x, $r) : $row($r)) : (is_string($r) ? $name($r) : $r); } continue; }
        array_walk_recursive($spec[$k], static function (&$x) use ($text): void { if (is_string($x)) { $x = $text($x); } });
        if ($k !== 'o' && $k !== 'live') { foreach (array_keys($v) as $f) { if (is_string($f) && $text($f) !== $f) { unset($spec[$k][$f]); } } }
    }
    return $spec;
}

function diagrams_all(PDO $pdo, array $q = []): array
{
    // une lecture ne crée rien : sans table, aucun diagramme ; une base d'avant la corbeille (sans deleted_at) se lit telle quelle
    if (!db_table_exists($pdo, 'diagrams') || !db_table_exists($pdo, 'diagram_links')) { return ['diagrams' => []]; }
    $hasTrash = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('diagrams') WHERE name='deleted_at'")->fetchColumn();
    if ($hasTrash && !(function_exists('kiosk_state') && !empty(kiosk_state()['on']))) { diagrams_purge_trash($pdo); } // 🗑 plus de 30 jours dans la corbeille : effacé (au chargement), jamais par la lecture d'un invité ou de la consultation
    $type = (string) ($q['entity_type'] ?? ''); $eid = safe_int($q['entity_id'] ?? 0);
    // la corbeille est à part : ?trash=1 ne rend qu'elle ; ?with_trash=1 (là où un diagramme est posé) la rend aussi, marquée deleted_at
    $trash = !empty($q['trash']); $withTrash = !empty($q['with_trash']);
    $live = !$hasTrash ? ($trash ? '0' : '1') : ($trash ? 'd.deleted_at IS NOT NULL' : ($withTrash ? '1' : 'd.deleted_at IS NULL'));
    if ($type !== '' && array_key_exists($type, DIAGRAM_LINK_TYPES) && $eid > 0) {
        $s = $pdo->prepare("SELECT d.* FROM diagrams d WHERE $live AND (d.id IN (SELECT diagram_id FROM diagram_links WHERE entity_type=? AND entity_id=?)
            OR (?='investigation' AND d.id IN (SELECT dl.diagram_id FROM diagram_links dl JOIN investigation_items ii ON ii.id=dl.entity_id WHERE dl.entity_type='investigation_item' AND ii.investigation_id=?)))
            ORDER BY d.position, d.name COLLATE NOCASE");
        $s->execute([$type, $eid, $type, $eid]);
    } else {
        $s = $pdo->query("SELECT d.* FROM diagrams d WHERE $live ORDER BY " . ($trash && $hasTrash ? 'd.deleted_at DESC' : 'd.position, d.name COLLATE NOCASE'));
    }
    $rows = $s->fetchAll();
    $revs = []; foreach ($rows as $r) { $revs[(int) $r['id']] = vl_rev($pdo, 'diagrams', (int) $r['id']); } // 🔁 la version lue, avant tout masquage
    if (function_exists('csep_guest_specs')) { $rows = csep_guest_specs($pdo, $rows); } // 🔒 consultation : lignes de vivants et de fiches confidentielles ôtées des Cartes à dessiner
    require_once __DIR__ . '/diagram_bulle.php';
    if ($rows && !dbl_viewer_is_owner()) { // 🔒 … et leurs noms, dans tous les autres diagrammes
        foreach ($rows as &$r) {
            $r['name'] = diagram_sans_vivants($pdo, ['name' => (string) $r['name']])['name'];
            $s = json_decode((string) $r['spec_json'], true); if (is_array($s)) { $r['spec_json'] = json_encode(diagram_sans_vivants($pdo, $s), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
        } unset($r);
    }
    $links = diagram_links_map($pdo, array_map(static fn($r) => (int) $r['id'], $rows));
    $labels = labels_for_entities($pdo, 'diagram', array_map(static fn($r) => (int) $r['id'], $rows));
    return ['diagrams' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => $r['name'], 'kind' => $r['kind'], 'spec' => json_decode((string) $r['spec_json'], true) ?: new stdClass(),
        'updated_at' => $r['updated_at'], 'rev' => $revs[(int) $r['id']] ?? '', 'created_at' => $r['created_at'] ?? '', 'favorite' => (int) ($r['favorite'] ?? 0), 'opened_at' => $r['opened_at'] ?? null, 'deleted_at' => $r['deleted_at'] ?? null,
        'links' => $links[(int) $r['id']] ?? [], 'labels' => $labels[(int) $r['id']] ?? []], $rows)];
}

function save_diagram(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    $name = mb_substr(safe_text($data['name'] ?? ''), 0, 200);
    if ($name === '') { $name = 'Mon diagramme'; }
    $kind = preg_replace('/[^a-z0-9_]/', '', (string) ($data['kind'] ?? '')) ?: 'columns';
    $spec = is_array($data['spec'] ?? null) ? $data['spec'] : [];
    $json = json_encode($spec, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($json === false || strlen($json) > DIAGRAM_SPEC_MAX) { throw new RuntimeException('Diagramme trop gros (plus de 1,5 Mo de données).'); }
    $kept = vl_check($pdo, 'diagrams', $id, $data);
    if ($id > 0) {
        $s = $pdo->prepare('UPDATE diagrams SET name=?, kind=?, spec_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?'); $s->execute([$name, $kind, $json, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Diagramme introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO diagrams(name, kind, spec_json, position) VALUES(?,?,?,(SELECT COALESCE(MAX(position),0)+10 FROM diagrams))')->execute([$name, $kind, $json]);
        $id = (int) $pdo->lastInsertId();
    }
    if ($kind === 'cartelibre' && function_exists('csep_after_save')) { csep_after_save($pdo, $id); }
    if (array_key_exists('links', $data)) { diagram_set_links($pdo, $id, is_array($data['links']) ? $data['links'] : []); }
    if (is_array($data['add_link'] ?? null)) { diagram_add_link($pdo, $id, $data['add_link']); }
    if (array_key_exists('label_ids', $data) && function_exists('set_label_links')) { set_label_links($pdo, ['entity_type' => 'diagram', 'entity_id' => $id, 'label_ids' => is_array($data['label_ids']) ? $data['label_ids'] : []]); }
    log_change($pdo, 'meta', 0, 'update', 'Diagramme enregistré : ' . $name);
    return ['id' => $id, 'rev' => vl_rev($pdo, 'diagrams', $id), 'kept' => $kept, 'rev_avant' => $GLOBALS['vl_avant'] ?? ''];
}

function diagram_add_link(PDO $pdo, int $id, array $l): void
{
    $type = (string) ($l['type'] ?? ''); $eid = safe_int($l['id'] ?? 0);
    if (!array_key_exists($type, DIAGRAM_LINK_TYPES) || $eid <= 0) { return; }
    $t = DIAGRAM_LINK_TYPES[$type];
    $s = $pdo->prepare("SELECT 1 FROM $t WHERE id=?"); $s->execute([$eid]);
    if ($s->fetchColumn()) { $pdo->prepare('INSERT OR IGNORE INTO diagram_links(diagram_id, entity_type, entity_id) VALUES(?,?,?)')->execute([$id, $type, $eid]); }
}

function link_diagram(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM diagrams WHERE id=?'); $s->execute([$id]);
    if (!$s->fetchColumn()) { throw new RuntimeException('Diagramme introuvable.'); }
    diagram_add_link($pdo, $id, ['type' => $data['type'] ?? '', 'id' => $data['entity_id'] ?? 0]);
    return ['id' => $id];
}

function diagram_set_links(PDO $pdo, int $id, array $links): void
{
    $pdo->prepare('DELETE FROM diagram_links WHERE diagram_id=?')->execute([$id]);
    foreach (array_slice($links, 0, 300) as $l) { if (is_array($l)) { diagram_add_link($pdo, $id, $l); } }
}

function delete_diagram(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $id = safe_int($data['id'] ?? 0);
    if ($id <= 0) { throw new RuntimeException('Diagramme introuvable.'); }
    if (array_key_exists('unlink', $data)) { // retirer seulement le lien avec une fiche, une enquête…
        $l = is_array($data['unlink']) ? $data['unlink'] : [];
        $pdo->prepare('DELETE FROM diagram_links WHERE diagram_id=? AND entity_type=? AND entity_id=?')->execute([$id, (string) ($l['type'] ?? ''), safe_int($l['id'] ?? 0)]);
        return ['id' => $id];
    }
    diagram_erase($pdo, $id);
    log_change($pdo, 'meta', 0, 'delete', 'Diagramme supprimé');
    return ['id' => $id];
}

function reorder_diagrams(PDO $pdo, array $data): array
{
    diagrams_ensure($pdo);
    $s = $pdo->prepare('UPDATE diagrams SET position=? WHERE id=?');
    foreach (array_slice(is_array($data['ids'] ?? null) ? $data['ids'] : [], 0, 2000) as $i => $id) { $s->execute([($i + 1) * 10, safe_int($id)]); }
    return ['ok' => true];
}

/** Une personne supprimée (to=0) ou fusionnée dans une autre : ses liens suivent */
function diagram_links_person(PDO $pdo, int $from, int $to): void
{
    diagrams_ensure($pdo);
    if ($to > 0) { $pdo->prepare("UPDATE OR IGNORE diagram_links SET entity_id=? WHERE entity_type='person' AND entity_id=?")->execute([$to, $from]); }
    $pdo->prepare("DELETE FROM diagram_links WHERE entity_type='person' AND entity_id=?")->execute([$from]);
}

/**
 * Des personnes pour une frise ou derrière une marque de diagramme (liste data-dfa-pids, ADN en chiffres…) : {people: [{id, name, gender, birth, death}], masked: {living, private}}.
 * 🔒 Vivants et fiches confidentielles : ôtés de la liste et seulement comptés (masked), comme la 💬 bulle (lib/diagram_bulle.php).
 *   ?vivants=1 : « Montrer aussi les vivants (seulement chez toi) » — écouté pour le propriétaire seulement (dbl_show_living) ; les confidentielles restent ôtées.
 *   ?for=edit : un outil où le propriétaire construit ses propres données (🧺 panier par critères, frise « Sa descendance », choix d'une
 *   personne dans l'éditeur) : tout, comme avant. En consultation ou pour un invité du réseau, ces deux demandes sont ignorées : tout reste masqué.
 */
function diagram_people(PDO $pdo, array $ids, array $q = []): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', array_slice($ids, 0, 500)))));
    if (!$ids) { return ['people' => [], 'masked' => ['living' => 0, 'private' => 0]]; }
    require_once __DIR__ . '/diagram_bulle.php';
    $edit = is_scalar($q['for'] ?? null) && (string) $q['for'] === 'edit' && dbl_viewer_is_owner();
    $hidden = $edit ? [] : dbl_hidden_for($pdo, $q);
    $in = implode(',', $ids);
    $rows = $pdo->query("SELECT p.id, p.first_name, p.last_name, p.gender,
            (SELECT COALESCE(NULLIF(e.sort_date,''), CAST(e.year AS TEXT), e.date_text) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND (COALESCE(e.sort_date,'')<>'' OR e.year IS NOT NULL OR COALESCE(e.date_text,'')<>'') ORDER BY t.gedcom_tag='BIRT' DESC, e.sort_date LIMIT 1) AS birth,
            (SELECT COALESCE(NULLIF(e.sort_date,''), CAST(e.year AS TEXT), e.date_text) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI') AND (COALESCE(e.sort_date,'')<>'' OR e.year IS NOT NULL OR COALESCE(e.date_text,'')<>'') ORDER BY t.gedcom_tag='DEAT' DESC, e.sort_date LIMIT 1) AS death
        FROM persons p WHERE p.id IN ($in)")->fetchAll();
    $order = array_flip($ids);
    usort($rows, static fn($a, $b) => $order[(int) $a['id']] <=> $order[(int) $b['id']]);
    $masked = ['living' => 0, 'private' => 0];
    $rows = array_values(array_filter($rows, static function ($r) use ($hidden, &$masked) {
        $h = $hidden[(int) $r['id']] ?? '';
        if ($h === 'living' || $h === 'private') { $masked[$h]++; return false; }
        return true;
    }));
    return ['people' => array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => trim($r['first_name'] . ' ' . $r['last_name']), 'gender' => (string) $r['gender'],
        'birth' => (string) ($r['birth'] ?? ''), 'death' => (string) ($r['death'] ?? '')], $rows), 'masked' => $masked];
}
