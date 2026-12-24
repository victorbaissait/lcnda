<?php
declare(strict_types=1);

/**
 * 📁 Dossiers de personnes (onglet Personnes) : des dossiers et des sous-dossiers, autant de niveaux qu'on veut, où l'on range qui on
 * veut — la famille ou non (les gens cités dans un document, un régiment, un village…). Ranger quelqu'un ne l'enlève jamais de la
 * liste ; une personne peut être dans plusieurs dossiers. Écran : assets/js/heritage-dossiers-personnes.js.
 *
 *   person_folders       (id, parent_id NULL = premier niveau, name, color, note, is_private, position, created_at, updated_at)
 *   person_folder_items  (folder_id, person_id, note « pourquoi elle est là », origin_json {kind,label,ref} d'où elle vient, position, added_at)
 *
 * Clés étrangères vers persons (ON DELETE CASCADE) : la fusion de deux fiches et la corbeille des personnes suivent toutes seules
 * (merge_person_references, person_delete_snapshot, api.php).
 * Lecture : pfd_tree · pfd_of &person= · pfd_page &id= [&deep=1&q=&sort=&offset=&limit=] · pfd_trash. Une lecture ne crée rien.
 * Écriture : pfd_write {op}. Chaque geste rend « undo » (les étapes qui le défont, à renvoyer telles quelles avec op=undo) ; un dossier
 * supprimé est aussi gardé dans l'historique (change_log) et peut être remis pendant 30 jours (op=restore).
 * 🔒 Consultation et invités : lecture seule ; ni dossier « confidentiel » (ni ses sous-dossiers), ni fiche confidentielle, ni note.
 */

const PFD_MAX_FOLDERS = 3000;   // garde-fous (pas une limite de l'écran)
const PFD_MAX_DEPTH = 60;
const PFD_MAX_ADD = 5000;

function pfd_ready(PDO $pdo): bool { return db_table_exists($pdo, 'person_folders') && db_table_exists($pdo, 'person_folder_items'); }

function pfd_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_folders (id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER REFERENCES person_folders(id) ON DELETE CASCADE,
        name TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', is_private INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS person_folder_items (folder_id INTEGER NOT NULL REFERENCES person_folders(id) ON DELETE CASCADE, person_id INTEGER NOT NULL REFERENCES persons(id) ON DELETE CASCADE,
        note TEXT NOT NULL DEFAULT '', origin_json TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(folder_id, person_id))");
    // 🧺 le panier créé avec le dossier, et s'il reçoit aussi les personnes rangées plus tard (colonnes ajoutées après coup)
    $has = array_column($pdo->query('PRAGMA table_info(person_folders)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    foreach (['basket_id' => 'INTEGER NOT NULL DEFAULT 0', 'basket_follow' => 'INTEGER NOT NULL DEFAULT 0'] as $c => $def) { if (!in_array($c, $has, true)) { $pdo->exec("ALTER TABLE person_folders ADD COLUMN {$c} {$def}"); } }
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_folder_items_person ON person_folder_items(person_id)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_person_folders_parent ON person_folders(parent_id)');
}

/** consultation, ou appareil invité du réseau */
function pfd_guest(): bool
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { return true; }
    return function_exists('lan_device') && lan_device() !== null;
}

/** les fiches confidentielles, cachées en consultation (la même règle que la colonne Personnes) : [id => 1] */
function pfd_hidden(PDO $pdo): array
{
    if (!pfd_guest()) { return []; }
    return array_fill_keys(array_map('intval', $pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1')->fetchAll(PDO::FETCH_COLUMN)), 1);
}

function pfd_clean(mixed $v, int $max): string
{
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', ' ', str_replace("\r\n", "\n", scalar_text($v))) ?? '';
    return mb_substr(trim($s), 0, $max);
}
function pfd_name(mixed $v): string { return mb_substr(trim(preg_replace('/\s+/u', ' ', pfd_clean($v, 400)) ?? ''), 0, 120); }
function pfd_color(mixed $v): string { $c = strtolower(scalar_text($v)); return preg_match('/^#[0-9a-f]{6}$/', $c) ? $c : ''; }

/** [id => {id, parent, name, color, note, private, position}] dans l'ordre des frères ; sans les dossiers confidentiels pour un invité */
function pfd_folders(PDO $pdo): array
{
    if (!pfd_ready($pdo)) { return []; }
    $out = [];
    foreach ($pdo->query('SELECT * FROM person_folders ORDER BY position, name COLLATE NOCASE, id')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $out[(int) $r['id']] = ['id' => (int) $r['id'], 'parent' => (int) ($r['parent_id'] ?? 0), 'name' => (string) $r['name'], 'color' => (string) $r['color'], 'note' => (string) $r['note'], 'private' => (int) $r['is_private'], 'position' => (int) $r['position'],
            'basket' => (int) ($r['basket_id'] ?? 0), 'follow' => (int) ($r['basket_follow'] ?? 0)];
    }
    foreach ($out as $id => $f) { if ($f['parent'] && !isset($out[$f['parent']])) { $out[$id]['parent'] = 0; } }
    if (pfd_guest()) {
        do { $n = count($out); foreach ($out as $id => $f) { if ($f['private'] || ($f['parent'] && !isset($out[$f['parent']]))) { unset($out[$id]); } } } while (count($out) !== $n);
        foreach ($out as &$f) { $f['note'] = ''; $f['basket'] = $f['follow'] = 0; } unset($f);
    }
    return $out;
}

/** [parent => [ids]] */
function pfd_children(array $folders): array
{
    $kids = [];
    foreach ($folders as $id => $f) { $kids[$f['parent']][] = $id; }
    return $kids;
}

/** le dossier et tous ses sous-dossiers */
function pfd_subtree(array $folders, int $id): array
{
    if (!isset($folders[$id])) { return []; }
    $kids = pfd_children($folders); $out = []; $todo = [$id];
    while ($todo) { $x = array_shift($todo); if (isset($out[$x])) { continue; } $out[$x] = 1; foreach ($kids[$x] ?? [] as $k) { $todo[] = $k; } }
    return array_keys($out);
}

/** ['Enquête', 'Soldats', '2e régiment'] */
function pfd_path(array $folders, int $id): array
{
    $out = []; $seen = [];
    while ($id && isset($folders[$id]) && !isset($seen[$id])) { $seen[$id] = 1; array_unshift($out, $folders[$id]['name']); $id = $folders[$id]['parent']; }
    return $out;
}

function pfd_exists(PDO $pdo, int $folder): bool { return $folder > 0 && isset(pfd_folders($pdo)[$folder]); }

/** la condition SQL « dans ce dossier (et ses sous-dossiers) » pour les listes de personnes (lib/people_audit.php) ; $p : l'alias de persons */
function pfd_where(PDO $pdo, string $folder, bool $deep, string $p = 'p'): string
{
    if ($folder === 'none') { return pfd_ready($pdo) ? "NOT EXISTS(SELECT 1 FROM person_folder_items pfi WHERE pfi.person_id={$p}.id)" : '1=1'; }
    $all = pfd_folders($pdo); $id = (int) $folder;
    if (!isset($all[$id])) { return '1=0'; }
    $ids = implode(',', array_map('intval', $deep ? pfd_subtree($all, $id) : [$id]));
    return "EXISTS(SELECT 1 FROM person_folder_items pfi WHERE pfi.person_id={$p}.id AND pfi.folder_id IN ({$ids}))";
}

/** les personnes d'un dossier (et de ses sous-dossiers) : [id => true] — les ensembles des diagrammes (lib/diagram_genea.php) */
function pfd_person_ids(PDO $pdo, int $folder, bool $deep = true): array
{
    $all = pfd_folders($pdo); if (!isset($all[$folder])) { return []; }
    $ids = implode(',', array_map('intval', $deep ? pfd_subtree($all, $folder) : [$folder]));
    return array_fill_keys(array_map('intval', $pdo->query("SELECT DISTINCT person_id FROM person_folder_items WHERE folder_id IN ({$ids})")->fetchAll(PDO::FETCH_COLUMN)), true);
}

/* ═════════ Lecture ═════════ */

function pfd_tree(PDO $pdo, bool $members = false): array
{
    $folders = pfd_folders($pdo); if (!$folders) { return ['folders' => [], 'people' => 0] + ($members ? ['members' => (object) []] : []); }
    $hidden = pfd_hidden($pdo); $in = [];
    foreach ($pdo->query('SELECT folder_id, person_id FROM person_folder_items')->fetchAll(PDO::FETCH_NUM) as [$f, $p]) { if (isset($folders[(int) $f]) && !isset($hidden[(int) $p])) { $in[(int) $f][(int) $p] = 1; } }
    $kids = pfd_children($folders); $deep = [];
    $sum = static function (int $id, int $d) use (&$sum, &$deep, $kids, $in): array {
        $s = $in[$id] ?? []; if ($d < PFD_MAX_DEPTH + 5) { foreach ($kids[$id] ?? [] as $k) { $s += $sum($k, $d + 1); } }
        $deep[$id] = count($s); return $s;
    };
    $all = []; foreach ($kids[0] ?? [] as $id) { $all += $sum($id, 1); }
    $tags = pfd_guest() || !function_exists('labels_for_entities') || !db_table_exists($pdo, 'label_links') ? [] : labels_for_entities($pdo, 'person_folder', array_keys($folders)); // 🏷️ (pas pour un invité)
    foreach (pfd_baskets_gone($pdo, $folders) as $id) { $folders[$id]['basket'] = $folders[$id]['follow'] = 0; }
    return ['folders' => array_values(array_map(static fn(array $f) => $f + ['n' => count($in[$f['id']] ?? []), 'total' => $deep[$f['id']] ?? 0, 'labels' => array_map(static fn($l) => ['id' => (int) $l['id'], 'name' => (string) $l['name'], 'color' => (string) $l['color']], $tags[$f['id']] ?? [])], $folders)), 'people' => count($all)]
        + ($members ? ['members' => (object) pfd_members($in)] : []);
}
/** [personne => [ses dossiers]] (la petite marque 📁 à côté des noms rangés) */
function pfd_members(array $in): array { $m = []; foreach ($in as $f => $ps) { foreach ($ps as $p => $_) { $m[$p][] = $f; } } return $m; }

function pfd_origin(string $json): ?array
{
    $o = $json !== '' ? json_decode($json, true) : null;
    return is_array($o) && ($o['label'] ?? '') !== '' ? ['kind' => (string) ($o['kind'] ?? ''), 'label' => (string) $o['label'], 'ref' => (string) ($o['ref'] ?? '')] : null;
}

function pfd_of(PDO $pdo, int $person): array
{
    $folders = pfd_folders($pdo); if (!$folders || !$person || isset(pfd_hidden($pdo)[$person])) { return ['folders' => []]; }
    $s = $pdo->prepare('SELECT folder_id, note, origin_json, added_at FROM person_folder_items WHERE person_id=?'); $s->execute([$person]);
    $out = []; $guest = pfd_guest();
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['folder_id']; if (!isset($folders[$id])) { continue; }
        $out[] = ['id' => $id, 'path' => pfd_path($folders, $id), 'color' => $folders[$id]['color'], 'note' => $guest ? '' : (string) $r['note'], 'origin' => $guest ? null : pfd_origin((string) $r['origin_json']), 'added' => (string) $r['added_at']];
    }
    usort($out, static fn($a, $b) => strnatcasecmp(implode(' › ', $a['path']), implode(' › ', $b['path'])));
    return ['folders' => $out];
}

const PFD_SORTS = ['name', 'birth', 'added', 'folder', 'hand'];

function pfd_page(PDO $pdo, array $q): array
{
    $folders = pfd_folders($pdo); $id = safe_int($q['id'] ?? 0);
    if (!isset($folders[$id])) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe plus.')); }
    $deep = (string) ($q['deep'] ?? '1') !== '0'; $ids = $deep ? pfd_subtree($folders, $id) : [$id]; $guest = pfd_guest(); $hidden = pfd_hidden($pdo);
    $items = [];
    foreach ($pdo->query('SELECT folder_id, person_id, note, origin_json, position, added_at FROM person_folder_items WHERE folder_id IN (' . implode(',', array_map('intval', $ids)) . ') ORDER BY position, added_at')->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $p = (int) $r['person_id']; if (isset($hidden[$p])) { continue; }
        $items[$p] ??= ['at' => [], 'note' => '', 'origin' => null, 'added' => (string) $r['added_at'], 'position' => (int) $r['position']];
        $items[$p]['at'][] = (int) $r['folder_id'];
        if (!$guest && $items[$p]['note'] === '') { $items[$p]['note'] = (string) $r['note']; }
        if (!$guest && !$items[$p]['origin']) { $items[$p]['origin'] = pfd_origin((string) $r['origin_json']); }
    }
    $people = [];
    foreach (array_chunk(array_keys($items), 400) as $part) {
        foreach ($pdo->query(person_select() . ' WHERE p.id IN (' . implode(',', $part) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $x = $items[(int) $r['id']];
            $people[] = ['id' => (int) $r['id'], 'name' => full_name($r), 'last_name' => (string) ($r['last_name'] ?? ''), 'first_name' => (string) ($r['first_name'] ?? ''), 'kind' => (string) ($r['kind'] ?? ''), 'gender' => (string) ($r['gender'] ?? ''), 'living_status' => (string) ($r['living_status'] ?? ''),
                'outside' => (int) ($r['outside_genealogy'] ?? 0), 'private' => (int) ($r['is_private'] ?? 0), 'portrait' => (string) ($r['portrait'] ?? ''), 'portrait_media_id' => (int) ($r['portrait_media_id'] ?? 0),
                'birth_date' => (string) ($r['birth_date'] ?? $r['bapt_date'] ?? ''), 'birth_year' => $r['birth_year'] ?? $r['bapt_year'] ?? null, 'death_date' => (string) ($r['death_date'] ?? $r['buri_date'] ?? ''), 'death_year' => $r['death_year'] ?? $r['buri_year'] ?? null,
                'occupation' => (string) ($r['occupation'] ?? '')] + $x;
        }
    }
    $total = count($people);
    $needle = pfd_clean($q['q'] ?? '', 120);
    if ($needle !== '') {
        $fold = static fn(string $s): string => trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower(ascii_fold($s))));
        $words = array_values(array_filter(explode(' ', $fold($needle)), static fn(string $w) => $w !== ''));
        $people = array_values(array_filter($people, static function (array $p) use ($fold, $words): bool { $h = $fold($p['name'] . ' ' . $p['note'] . ' ' . $p['occupation'] . ' ' . $p['birth_date'] . ' ' . $p['death_date'] . ' ' . ($p['origin']['label'] ?? '')); foreach ($words as $w) { if (!str_contains($h, $w)) { return false; } } return true; }));
    }
    $sort = in_array($q['sort'] ?? '', PFD_SORTS, true) ? (string) $q['sort'] : 'name'; $rank = array_flip($ids);
    $by = static fn(array $p): string => mb_strtolower($p['last_name'] . ' ' . $p['first_name']);
    usort($people, static function (array $a, array $b) use ($sort, $by, $rank): int {
        $c = match ($sort) {
            'birth' => ($a['birth_year'] === null) <=> ($b['birth_year'] === null) ?: (int) $a['birth_year'] <=> (int) $b['birth_year'],
            'added' => strcmp($b['added'], $a['added']), 'folder' => ($rank[$a['at'][0]] ?? 0) <=> ($rank[$b['at'][0]] ?? 0), 'hand' => $a['position'] <=> $b['position'], default => 0,
        };
        return $c ?: strnatcasecmp($by($a), $by($b)) ?: $a['id'] <=> $b['id'];
    });
    $off = max(0, safe_int($q['offset'] ?? 0)); $lim = min(1000, max(20, safe_int($q['limit'] ?? 200, 200)));
    $f = $folders[$id];
    return ['folder' => $f + ['path' => pfd_path($folders, $id)], 'total' => $total, 'found' => count($people), 'offset' => $off, 'limit' => $lim, 'people' => array_slice($people, $off, $lim)];
}

/** les dossiers supprimés depuis moins de 30 jours et pas encore remis */
function pfd_trash(PDO $pdo): array
{
    if (pfd_guest()) { return ['items' => []]; }
    $out = [];
    foreach ($pdo->query("SELECT id, entity_id, summary, before_json, created_at FROM change_log WHERE entity_type='person_folder' AND action='delete' AND created_at > datetime('now','-30 day') ORDER BY id DESC LIMIT 60")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $b = json_decode((string) $r['before_json'], true); if (empty($b['_pfd']) || empty($b['folders'][0])) { continue; }
        $s = $pdo->prepare("SELECT 1 FROM change_log WHERE entity_type='person_folder' AND action='restore' AND entity_id=? AND id>? LIMIT 1"); $s->execute([(int) $r['entity_id'], (int) $r['id']]);
        if ($s->fetchColumn()) { continue; }
        $out[] = ['log' => (int) $r['id'], 'name' => (string) ($b['folders'][0]['name'] ?? ''), 'folders' => count($b['folders']), 'people' => count(array_unique(array_column($b['items'] ?? [], 'person_id'))), 'at' => (string) $r['created_at']];
    }
    return ['items' => $out];
}

/* ═════════ Écriture ═════════ */

/** les numéros de personnes envoyés, uniques, qui existent */
function pfd_people(PDO $pdo, mixed $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array($ids) ? $ids : [], 0, PFD_MAX_ADD)), static fn(int $n) => $n > 0)));
    $ok = [];
    foreach (array_chunk($ids, 500) as $part) { foreach ($pdo->query('SELECT id FROM persons WHERE id IN (' . implode(',', $part) . ')')->fetchAll(PDO::FETCH_COLUMN) as $id) { $ok[(int) $id] = 1; } }
    return array_values(array_filter($ids, static fn(int $id) => isset($ok[$id])));
}

/** ranger des personnes dans un dossier ; une personne déjà dedans y reste comme elle est. Rend qui a été ajouté et qui y était déjà. */
function pfd_add(PDO $pdo, int $folder, array $personIds, string $note = '', array $origin = []): array
{
    pfd_ensure($pdo);
    $s = $pdo->prepare('SELECT 1 FROM person_folders WHERE id=?'); $s->execute([$folder]); if (!$s->fetchColumn()) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe plus.')); } $s->closeCursor();
    $ids = pfd_people($pdo, $personIds);
    $o = array_filter(['kind' => pfd_clean($origin['kind'] ?? '', 30), 'label' => pfd_clean($origin['label'] ?? '', 300), 'ref' => pfd_clean($origin['ref'] ?? '', 120)], static fn($x) => $x !== '');
    $pos = (int) $pdo->query('SELECT COALESCE(MAX(position),0) FROM person_folder_items WHERE folder_id=' . $folder)->fetchColumn();
    $ins = $pdo->prepare('INSERT OR IGNORE INTO person_folder_items(folder_id, person_id, note, origin_json, position) VALUES(?,?,?,?,?)');
    $added = []; $already = []; $note = pfd_clean($note, 2000); $json = $o ? (string) json_encode($o, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) : '';
    foreach ($ids as $id) { $ins->execute([$folder, $id, $note, $json, ++$pos]); if ($ins->rowCount()) { $added[] = $id; } else { $already[] = $id; } }
    if ($added) { // 🧺 le panier de ce dossier, et celui d'un dossier au-dessus, les reçoivent aussi (si on l'a demandé)
        $all = pfd_folders($pdo); $gone = pfd_baskets_gone($pdo, $all); $seen = [];
        for ($f = $folder; $f && isset($all[$f]) && !isset($seen[$f]); $f = $all[$f]['parent']) { $seen[$f] = 1; if ($all[$f]['follow'] && $all[$f]['basket'] && !in_array($f, $gone, true)) { $x = pfd_basket_put($pdo, $all[$f]['basket'], $f, $added); if ($x) { pfd_basket_steps(['op' => 'basket_out', 'items' => $x]); } } }
    }
    return ['added' => $added, 'already' => $already];
}

/** sortir des personnes d'un dossier (elles restent dans la base) ; rend les lignes retirées, à remettre telles quelles */
function pfd_take(PDO $pdo, int $folder, array $personIds): array
{
    if (!pfd_ready($pdo)) { return []; }
    $ids = array_values(array_unique(array_filter(array_map('intval', array_slice($personIds, 0, PFD_MAX_ADD))))); $rows = [];
    foreach (array_chunk($ids, 500) as $part) {
        $in = implode(',', $part);
        foreach ($pdo->query("SELECT folder_id, person_id, note, origin_json, position, added_at FROM person_folder_items WHERE folder_id={$folder} AND person_id IN ({$in})")->fetchAll(PDO::FETCH_ASSOC) as $r) { $rows[] = $r; }
        $pdo->exec("DELETE FROM person_folder_items WHERE folder_id={$folder} AND person_id IN ({$in})");
    }
    return $rows;
}

/** remettre des lignes retirées (dossier et personne doivent exister encore) ; rend [dossier => [personnes vraiment remises]] */
function pfd_put(PDO $pdo, mixed $rows): array
{
    pfd_ensure($pdo); $n = [];
    $ins = $pdo->prepare('INSERT OR IGNORE INTO person_folder_items(folder_id, person_id, note, origin_json, position, added_at) SELECT ?,?,?,?,?,COALESCE(NULLIF(?,\'\'),CURRENT_TIMESTAMP) WHERE EXISTS(SELECT 1 FROM person_folders WHERE id=?) AND EXISTS(SELECT 1 FROM persons WHERE id=?)');
    foreach (array_slice(is_array($rows) ? $rows : [], 0, 200000) as $r) {
        if (!is_array($r)) { continue; } $f = (int) ($r['folder_id'] ?? 0); $p = (int) ($r['person_id'] ?? 0); if (!$f || !$p) { continue; }
        $o = json_decode(scalar_text($r['origin_json'] ?? ''), true); $at = scalar_text($r['added_at'] ?? '');
        $ins->execute([$f, $p, pfd_clean($r['note'] ?? '', 2000), is_array($o) ? (string) json_encode(array_map(static fn($x) => pfd_clean($x, 300), array_intersect_key($o, ['kind' => 1, 'label' => 1, 'ref' => 1])), JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) : '', (int) ($r['position'] ?? 0), preg_match('/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d$/', $at) ? $at : '', $f, $p]);
        if ($ins->rowCount()) { $n[$f][] = $p; }
    }
    return $n;
}

/** un dossier peut-il aller là ? (jamais dans lui-même ni dans un de ses sous-dossiers) */
function pfd_can_move(array $folders, int $id, int $parent): void
{
    if (!$parent) { return; }
    if (!isset($folders[$parent])) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe plus.')); }
    if ($id && in_array($parent, pfd_subtree($folders, $id), true)) { throw new LcndaBadInput(i18n_t($parent === $id ? 'Un dossier ne peut pas aller dans lui-même.' : 'Un dossier ne peut pas aller dans un de ses propres sous-dossiers.')); }
    $height = static function (int $x) use (&$height, $folders): int { $k = pfd_children($folders)[$x] ?? []; return 1 + ($k ? max(array_map($height, $k)) : 0); };
    if (count(pfd_path($folders, $parent)) + ($id ? $height($id) : 1) > PFD_MAX_DEPTH) { throw new LcndaBadInput(i18n_t('Ce dossier est déjà très profond : choisis un dossier plus haut.')); }
}

/** [[dossier, [personnes]], …] d'une demande {id, persons} ou {moves: [{id, persons}, …]} */
function pfd_moves(array $d, int $id): array
{
    if (!is_array($d['moves'] ?? null)) { return [[$id, (array) ($d['persons'] ?? [])]]; }
    $out = []; foreach (array_slice($d['moves'], 0, 2000) as $m) { if (is_array($m) && !empty($m['id'])) { $out[] = [(int) $m['id'], (array) ($m['persons'] ?? [])]; } }
    return $out;
}

function pfd_row(PDO $pdo, int $id): array
{
    $s = $pdo->prepare('SELECT * FROM person_folders WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { throw new LcndaBadInput(i18n_t('Ce dossier n’existe plus.')); }
    return $r;
}

/* ═════════ 🏷️ Les étiquettes d'un dossier, 🧺 son panier ═════════ */

/** les étiquettes d'un dossier, exactement celles-là ; rend celles d'avant (« ↶ Annuler ») */
function pfd_labels_set(PDO $pdo, int $folder, mixed $ids): array
{
    $old = db_table_exists($pdo, 'label_links') ? array_map('intval', $pdo->query("SELECT label_id FROM label_links WHERE entity_type='person_folder' AND entity_id={$folder} ORDER BY label_id")->fetchAll(PDO::FETCH_COLUMN)) : [];
    $want = array_values(array_unique(array_filter(array_map('intval', array_slice(is_array($ids) ? $ids : [], 0, 50))))); sort($want); if ($want === $old) { return $old; }
    $pdo->exec("DELETE FROM label_links WHERE entity_type='person_folder' AND entity_id={$folder}");
    $ins = $pdo->prepare("INSERT OR IGNORE INTO label_links(label_id, entity_type, entity_id) SELECT id, 'person_folder', CAST(? AS INTEGER) FROM labels WHERE id=CAST(? AS INTEGER)");
    foreach ($want as $l) { $ins->execute([$folder, $l]); }
    return $old;
}

/** les dossiers dont le panier a été supprimé depuis */
function pfd_baskets_gone(PDO $pdo, array $folders): array
{
    $b = array_filter(array_map(static fn($f) => (int) ($f['basket'] ?? 0), $folders)); if (!$b) { return []; }
    $live = db_table_exists($pdo, 'cx_baskets') ? array_flip(array_map('intval', $pdo->query('SELECT id FROM cx_baskets WHERE id IN (' . implode(',', $b) . ')')->fetchAll(PDO::FETCH_COLUMN))) : [];
    return array_keys(array_filter($b, static fn($x) => !isset($live[$x])));
}

/** ce que les paniers ont reçu pendant ce geste : à ressortir avec « ↶ Annuler » */
function pfd_basket_steps(array $add = [], bool $take = false): array
{
    static $steps = [];
    if ($add) { $steps[] = $add; }
    if (!$take) { return []; }
    $r = $steps; $steps = []; return $r;
}

/** des personnes dans le panier d'un dossier (jamais deux fois la même) ; rend les numéros des éléments ajoutés */
function pfd_basket_put(PDO $pdo, int $basket, int $folder, array $personIds): array
{
    require_once __DIR__ . '/connexions.php'; if (!$personIds || !$basket) { return []; }
    $in = array_flip(array_map('intval', $pdo->query("SELECT ref_id FROM cx_basket_items WHERE basket_id={$basket} AND kind='person'")->fetchAll(PDO::FETCH_COLUMN)));
    $ids = array_values(array_filter(array_map('intval', $personIds), static fn($p) => $p > 0 && !isset($in[$p]))); $made = [];
    $label = '📁 ' . implode(' › ', pfd_path(pfd_folders($pdo), $folder));
    foreach (array_chunk($ids, 400) as $part) {
        $name = []; foreach ($pdo->query("SELECT id, TRIM(COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) AS n FROM persons WHERE id IN (" . implode(',', $part) . ')')->fetchAll(PDO::FETCH_ASSOC) as $r) { $name[(int) $r['id']] = (string) $r['n']; }
        $items = []; foreach ($part as $p) { if (isset($name[$p])) { $items[] = ['kind' => 'person', 'ref_id' => $p, 'title' => $name[$p] !== '' ? $name[$p] : i18n_t('Sans nom'), 'origin' => ['kind' => 'person_folder', 'id' => $folder, 'label' => $label]]; } }
        if ($items) { $made = [...$made, ...cx_basket_add($pdo, ['basket_id' => $basket, 'items' => $items])['ids']]; }
    }
    return $made;
}

/** créer le panier d'un dossier, avec toutes ses personnes (sous-dossiers compris) */
function pfd_basket_make(PDO $pdo, int $id, bool $follow): int
{
    require_once __DIR__ . '/connexions.php'; cx_schema($pdo); cx_default_basket($pdo); $r = pfd_row($pdo, $id); // (« Mon panier » d'abord : il en reste toujours un)
    $pdo->prepare('INSERT INTO cx_baskets(name, icon, color, note) VALUES(?,?,?,?)')->execute([(string) $r['name'], '📁', (string) $r['color'], i18n_t('Le panier du dossier de personnes « {n} »', ['n' => (string) $r['name']])]);
    $basket = (int) $pdo->lastInsertId();
    $pdo->prepare('UPDATE person_folders SET basket_id=CAST(? AS INTEGER), basket_follow=CAST(? AS INTEGER) WHERE id=CAST(? AS INTEGER)')->execute([$basket, $follow ? 1 : 0, $id]);
    pfd_basket_put($pdo, $basket, $id, array_keys(pfd_person_ids($pdo, $id)));
    return $basket;
}

/** supprimer un dossier. $deep : avec tous ses sous-dossiers ; sinon ce qu'il contient remonte d'un niveau. Les personnes, elles, restent dans la base. */
function pfd_delete(PDO $pdo, int $id, bool $deep): array
{
    $row = pfd_row($pdo, $id); $all = pfd_folders($pdo); $parent = (int) ($row['parent_id'] ?? 0); $ids = $deep ? pfd_subtree($all, $id) : [$id];
    $in = implode(',', array_map('intval', $ids));
    $rows = $pdo->query("SELECT * FROM person_folders WHERE id IN ({$in})")->fetchAll(PDO::FETCH_ASSOC);
    usort($rows, static fn($a, $b) => array_search((int) $a['id'], $ids, true) <=> array_search((int) $b['id'], $ids, true)); // le dossier d'abord, puis ses sous-dossiers
    $items = $pdo->query("SELECT * FROM person_folder_items WHERE folder_id IN ({$in})")->fetchAll(PDO::FETCH_ASSOC);
    $tags = db_table_exists($pdo, 'label_links') ? $pdo->query("SELECT entity_id, label_id FROM label_links WHERE entity_type='person_folder' AND entity_id IN ({$in})")->fetchAll(PDO::FETCH_ASSOC) : [];
    if ($tags) { $pdo->exec("DELETE FROM label_links WHERE entity_type='person_folder' AND entity_id IN ({$in})"); }
    $kids = []; $up = [];
    if (!$deep) {
        $kids = array_map('intval', $pdo->query("SELECT id FROM person_folders WHERE parent_id={$id} ORDER BY position, id")->fetchAll(PDO::FETCH_COLUMN));
        if ($kids) { $pdo->prepare('UPDATE person_folders SET parent_id=? WHERE parent_id=?')->execute([$parent ?: null, $id]); }
        if ($parent && $items) { // ses personnes remontent dans le dossier du dessus (sauf celles qui y sont déjà)
            $had = array_flip(array_map('intval', $pdo->query('SELECT person_id FROM person_folder_items WHERE folder_id=' . $parent)->fetchAll(PDO::FETCH_COLUMN)));
            $new = array_values(array_filter($items, static fn($r) => !isset($had[(int) $r['person_id']])));
            pfd_put($pdo, array_map(static fn($r) => ['folder_id' => $parent] + $r, $new)); $up = array_map(static fn($r) => (int) $r['person_id'], $new);
        }
    }
    log_change($pdo, 'person_folder', $id, 'delete', i18n_t('Dossier de personnes supprimé : {n}', ['n' => $row['name']]), ['_pfd' => 1, 'folders' => $rows, 'items' => $items, 'kids' => $kids, 'parent' => $parent, 'up' => $up, 'deep' => $deep ? 1 : 0, 'tags' => $tags], null);
    $log = (int) $pdo->lastInsertId();
    $pdo->exec("DELETE FROM person_folder_items WHERE folder_id IN ({$in})");
    foreach (array_reverse($ids) as $x) { $pdo->exec('DELETE FROM person_folders WHERE id=' . (int) $x); }
    return ['log' => $log, 'folders' => count($rows), 'people' => count(array_unique(array_column($items, 'person_id')))];
}

/** remettre un dossier supprimé (« ↶ Annuler », ou la liste des dossiers supprimés) */
function pfd_restore(PDO $pdo, int $log): array
{
    $s = $pdo->prepare("SELECT entity_id, before_json FROM change_log WHERE id=? AND entity_type='person_folder' AND action='delete'"); $s->execute([$log]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    $b = $r ? json_decode((string) $r['before_json'], true) : null; if (empty($b['_pfd'])) { throw new LcndaBadInput(i18n_t('Cette suppression n’a pas été trouvée.')); }
    pfd_ensure($pdo); $id = (int) $r['entity_id'];
    if (isset(pfd_folders($pdo)[$id])) { return ['id' => $id, 'already' => true]; }
    $has = $pdo->prepare('SELECT 1 FROM person_folders WHERE id=?');
    $ins = $pdo->prepare('INSERT OR IGNORE INTO person_folders(id, parent_id, name, color, note, is_private, position, created_at) VALUES(?,?,?,?,?,?,?,?)');
    foreach ($b['folders'] as $f) { $p = (int) ($f['parent_id'] ?? 0); if ($p) { $has->execute([$p]); if (!$has->fetchColumn()) { $p = 0; } $has->closeCursor(); } $ins->execute([(int) $f['id'], $p ?: null, (string) $f['name'], (string) $f['color'], (string) $f['note'], (int) $f['is_private'], (int) $f['position'], (string) $f['created_at']]); }
    $bk = $pdo->prepare('UPDATE person_folders SET basket_id=CAST(? AS INTEGER), basket_follow=CAST(? AS INTEGER) WHERE id=CAST(? AS INTEGER)'); foreach ($b['folders'] as $f) { if (!empty($f['basket_id'])) { $bk->execute([(int) $f['basket_id'], (int) ($f['basket_follow'] ?? 0), (int) $f['id']]); } }
    $tags = []; foreach ($b['tags'] ?? [] as $t) { $tags[(int) $t['entity_id']][] = (int) $t['label_id']; } foreach ($tags as $f => $l) { pfd_labels_set($pdo, $f, $l); }
    $n = pfd_put($pdo, $b['items'] ?? []);
    foreach ($b['kids'] ?? [] as $k) { $pdo->exec("UPDATE person_folders SET parent_id={$id} WHERE id=" . (int) $k . ' AND COALESCE(parent_id,0)=' . (int) $b['parent']); }
    if (!empty($b['up']) && !empty($b['parent'])) { pfd_take($pdo, (int) $b['parent'], $b['up']); }
    log_change($pdo, 'person_folder', $id, 'restore', i18n_t('Dossier de personnes remis : {n}', ['n' => (string) ($b['folders'][0]['name'] ?? '')]), null, ['restored_from_change_id' => $log]);
    return ['id' => $id, 'people' => array_sum(array_map('count', $n)), 'deep' => !empty($b['deep'])];
}

function pfd_write(PDO $pdo, array $d): array
{
    pfd_ensure($pdo); $op = (string) ($d['op'] ?? ''); $id = safe_int($d['id'] ?? 0); $out = []; $undo = [];
    switch ($op) {
        case 'create':
            $name = pfd_name($d['name'] ?? ''); if ($name === '') { throw new LcndaBadInput(i18n_t('Donne un nom au dossier.')); }
            $all = pfd_folders($pdo); if (count($all) >= PFD_MAX_FOLDERS) { throw new LcndaBadInput(i18n_t('Il y a déjà énormément de dossiers : range ou supprime-en quelques-uns.')); }
            $parent = safe_int($d['parent'] ?? 0); pfd_can_move($all, 0, $parent);
            $pos = 1 + (int) $pdo->query('SELECT COALESCE(MAX(position),0) FROM person_folders WHERE COALESCE(parent_id,0)=' . $parent)->fetchColumn();
            $pdo->prepare('INSERT INTO person_folders(parent_id, name, color, note, is_private, position) VALUES(?,?,?,?,?,?)')->execute([$parent ?: null, $name, pfd_color($d['color'] ?? ''), pfd_clean($d['note'] ?? '', 4000), empty($d['private']) ? 0 : 1, $pos]);
            $id = (int) $pdo->lastInsertId(); log_change($pdo, 'person_folder', $id, 'create', i18n_t('Dossier de personnes créé : {n}', ['n' => $name]), null, ['name' => $name]);
            if (!empty($d['persons'])) { $out += pfd_add($pdo, $id, (array) $d['persons'], pfd_clean($d['item_note'] ?? '', 2000), is_array($d['origin'] ?? null) ? $d['origin'] : []); }
            if (!empty($d['labels'])) { pfd_labels_set($pdo, $id, $d['labels']); }
            if (!empty($d['basket'])) { $out['basket'] = pfd_basket_make($pdo, $id, !empty($d['basket_follow'])); $undo[] = ['op' => 'basket_drop', 'basket' => $out['basket']]; }
            array_unshift($undo, ['op' => 'delete', 'id' => $id, 'deep' => 1]);
            break;
        case 'edit':
            $r = pfd_row($pdo, $id); $set = []; $old = ['op' => 'edit', 'id' => $id];
            if (array_key_exists('name', $d)) { $n = pfd_name($d['name']); if ($n === '') { throw new LcndaBadInput(i18n_t('Donne un nom au dossier.')); } $set['name'] = $n; $old['name'] = $r['name']; }
            if (array_key_exists('color', $d)) { $set['color'] = pfd_color($d['color']); $old['color'] = $r['color']; }
            if (array_key_exists('note', $d)) { $set['note'] = pfd_clean($d['note'], 4000); $old['note'] = $r['note']; }
            if (array_key_exists('private', $d)) { $set['is_private'] = empty($d['private']) ? 0 : 1; $old['private'] = (int) $r['is_private']; }
            if (array_key_exists('basket_id', $d)) { $set['basket_id'] = safe_int($d['basket_id']); $old['basket_id'] = (int) $r['basket_id']; } // (« ↶ Annuler »)
            if (array_key_exists('basket_follow', $d)) { $set['basket_follow'] = empty($d['basket_follow']) ? 0 : 1; $old['basket_follow'] = (int) $r['basket_follow']; }
            if (array_key_exists('labels', $d)) { $old['labels'] = pfd_labels_set($pdo, $id, $d['labels']); }
            if ($set) { $pdo->prepare('UPDATE person_folders SET ' . implode(',', array_map(static fn($k) => $k . '=?', array_keys($set))) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...array_values($set), $id]); }
            $undo[] = $old;
            if (!empty($d['basket'])) { // 🧺 lui créer un panier (ou un nouveau, si le sien a été supprimé)
                $f = pfd_folders($pdo); $has = $f[$id]['basket'] ?? 0;
                if (!$has || in_array($id, pfd_baskets_gone($pdo, $f), true)) { $undo[0] += ['basket_id' => 0, 'basket_follow' => 0]; $out['basket'] = pfd_basket_make($pdo, $id, !empty($d['basket_follow'])); $undo[] = ['op' => 'basket_drop', 'basket' => $out['basket']]; }
            }
            break;
        case 'basket_drop': case 'basket_back': case 'basket_out': // ↶ et ↷ : le panier créé avec le dossier, ou les personnes qu'il a reçues
            require_once __DIR__ . '/connexions.php'; cx_schema($pdo);
            if ($op === 'basket_out') { $rows = cx_basket_remove($pdo, ['ids' => (array) ($d['items'] ?? [])])['removed']; if ($rows) { $undo[] = ['op' => 'basket_back', 'rows' => $rows]; } }
            elseif ($op === 'basket_drop') { $b = safe_int($d['basket'] ?? 0); if ($b && $pdo->query('SELECT 1 FROM cx_baskets WHERE id=' . $b)->fetchColumn()) { $r = cx_api_post_op($pdo, 'basket_delete', ['basket_id' => $b]); $undo[] = ['op' => 'basket_back', 'gone' => ['basket' => $r['basket'], 'rows' => $r['rows']]]; } }
            elseif (!empty($d['rows'])) { cx_basket_restore($pdo, ['rows' => $d['rows']]); $undo[] = ['op' => 'basket_out', 'items' => array_map(static fn($r) => (int) ($r['id'] ?? 0), (array) $d['rows'])]; }
            elseif (is_array($d['gone'] ?? null)) { cx_api_post_op($pdo, 'basket_undelete', $d['gone']); $undo[] = ['op' => 'basket_drop', 'basket' => (int) ($d['gone']['basket']['id'] ?? 0)]; }
            break;
        case 'move': // {id, parent, before: id d'un frère | 0 = à la fin}
            $all = pfd_folders($pdo); $r = pfd_row($pdo, $id); $parent = safe_int($d['parent'] ?? 0); pfd_can_move($all, $id, $parent);
            $old = array_values(pfd_children($all)[(int) ($r['parent_id'] ?? 0)] ?? []); $i = array_search($id, $old, true);
            $undo[] = ['op' => 'move', 'id' => $id, 'parent' => (int) ($r['parent_id'] ?? 0), 'before' => $i === false ? 0 : (int) ($old[$i + 1] ?? 0)];
            $new = array_values(array_filter(pfd_children($all)[$parent] ?? [], static fn($x) => $x !== $id)); $before = safe_int($d['before'] ?? 0); $k = $before ? array_search($before, $new, true) : false;
            array_splice($new, $k === false ? count($new) : $k, 0, [$id]);
            $pdo->prepare('UPDATE person_folders SET parent_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$parent ?: null, $id]);
            $up = $pdo->prepare('UPDATE person_folders SET position=? WHERE id=?'); foreach ($new as $n => $x) { $up->execute([$n + 1, $x]); }
            break;
        case 'delete':
            $out += pfd_delete($pdo, $id, !empty($d['deep'])); $undo[] = ['op' => 'restore', 'log' => $out['log']];
            break;
        case 'restore':
            $out += pfd_restore($pdo, safe_int($d['log'] ?? 0)); $id = (int) $out['id']; if (empty($out['already'])) { $undo[] = ['op' => 'delete', 'id' => $id, 'deep' => $out['deep'] ? 1 : 0]; }
            break;
        case 'add':
            $r = pfd_add($pdo, $id, (array) ($d['persons'] ?? []), pfd_clean($d['note'] ?? '', 2000), is_array($d['origin'] ?? null) ? $d['origin'] : []); $out += $r;
            if ($r['added']) { $undo[] = ['op' => 'take', 'id' => $id, 'persons' => $r['added']]; }
            break;
        case 'take':
            $rows = []; foreach (pfd_moves($d, $id) as [$f, $p]) { $rows = [...$rows, ...pfd_take($pdo, $f, $p)]; } $out['taken'] = count($rows); if ($rows) { $undo[] = ['op' => 'put', 'rows' => $rows]; }
            break;
        case 'put':
            $n = pfd_put($pdo, $d['rows'] ?? []); $out['put'] = array_sum(array_map('count', $n)); if ($n) { $undo[] = ['op' => 'take', 'moves' => array_map(static fn($f, $p) => ['id' => $f, 'persons' => $p], array_keys($n), $n)]; }
            break;
        case 'transfer': // changer de dossier : {id: d'où, persons} ou {moves: [{id, persons}]}, to: où
            $to = safe_int($d['to'] ?? 0); pfd_row($pdo, $to); $rows = [];
            foreach (pfd_moves($d, $id) as [$f, $p]) { if ($f !== $to) { $rows = [...$rows, ...pfd_take($pdo, $f, $p)]; } } if (!$rows) { break; }
            $had = array_flip(array_map('intval', $pdo->query('SELECT person_id FROM person_folder_items WHERE folder_id=' . $to)->fetchAll(PDO::FETCH_COLUMN)));
            pfd_put($pdo, array_map(static fn($r) => ['folder_id' => $to] + $r, $rows)); $out['moved'] = count(array_unique(array_column($rows, 'person_id'))); $id = $to;
            $undo[] = ['op' => 'take', 'id' => $to, 'persons' => array_values(array_filter(array_map(static fn($r) => (int) $r['person_id'], $rows), static fn($p) => !isset($had[$p])))]; $undo[] = ['op' => 'put', 'rows' => $rows];
            break;
        case 'set_of': // les dossiers d'une ou plusieurs personnes : {persons, folders} exactement ceux-là (une personne), ou en ajouter (plusieurs)
            $people = pfd_people($pdo, $d['persons'] ?? []); $want = array_values(array_unique(array_filter(array_map('intval', (array) ($d['folders'] ?? []))))); $all = pfd_folders($pdo);
            if (!$people) { throw new LcndaBadInput(i18n_t('Cette personne n’existe plus.')); }
            $n = 0; $gone = 0;
            foreach ($want as $f) { if (!isset($all[$f])) { continue; } $r = pfd_add($pdo, $f, $people); if ($r['added']) { $n += count($r['added']); $undo[] = ['op' => 'take', 'id' => $f, 'persons' => $r['added']]; } }
            if (count($people) === 1 && empty($d['only_add'])) {
                foreach ($pdo->query('SELECT folder_id FROM person_folder_items WHERE person_id=' . $people[0])->fetchAll(PDO::FETCH_COLUMN) as $f) { if (!in_array((int) $f, $want, true)) { $rows = pfd_take($pdo, (int) $f, $people); $gone += count($rows); $undo[] = ['op' => 'put', 'rows' => $rows]; } }
            }
            $out += ['added_n' => $n, 'taken' => $gone];
            break;
        case 'note': // pourquoi elle est là : {id, person, note}
            $p = safe_int($d['person'] ?? 0); $s = $pdo->prepare('SELECT note FROM person_folder_items WHERE folder_id=? AND person_id=?'); $s->execute([$id, $p]); $old = $s->fetchColumn(); $s->closeCursor();
            if ($old === false) { throw new LcndaBadInput(i18n_t('Cette personne n’est plus dans ce dossier.')); }
            $pdo->prepare('UPDATE person_folder_items SET note=? WHERE folder_id=? AND person_id=?')->execute([pfd_clean($d['note'] ?? '', 2000), $id, $p]);
            $undo[] = ['op' => 'note', 'id' => $id, 'person' => $p, 'note' => (string) $old];
            break;
        case 'order': // les personnes d'un dossier, rangées à la main : {id, persons: [dans l'ordre]}
            pfd_row($pdo, $id); $before = array_map('intval', $pdo->query("SELECT person_id FROM person_folder_items WHERE folder_id={$id} ORDER BY position, added_at")->fetchAll(PDO::FETCH_COLUMN));
            $want = array_values(array_intersect(array_values(array_unique(array_map('intval', (array) ($d['persons'] ?? [])))), $before)); $want = [...$want, ...array_values(array_diff($before, $want))];
            $up = $pdo->prepare('UPDATE person_folder_items SET position=? WHERE folder_id=? AND person_id=?'); foreach ($want as $n => $p) { $up->execute([$n + 1, $id, $p]); }
            $undo[] = ['op' => 'order', 'id' => $id, 'persons' => $before];
            break;
        case 'people': // des gens à ranger là : {id} une fiche qui existe, ou {first_name, last_name, gender, living_status, birth, death, outside, note} une fiche à créer
            pfd_row($pdo, $id); require_once __DIR__ . '/people_audit.php'; $made = []; $events = []; $added = [];
            foreach (array_slice(is_array($d['people'] ?? null) ? $d['people'] : [], 0, 200) as $p) {
                if (!is_array($p)) { continue; } $before = count($made); $pid = pa_qf_person($pdo, $p, 'unknown', $made); if (!$pid) { continue; }
                if (count($made) > $before) {
                    if (!empty($p['outside'])) { $pdo->prepare('UPDATE persons SET outside_genealogy=1 WHERE id=?')->execute([$pid]); }
                    pa_qf_event($pdo, 'BIRT', ['event_scope' => 'person', 'person_id' => $pid], pfd_clean($p['birth'] ?? '', 120), '', $events);
                    pa_qf_event($pdo, 'DEAT', ['event_scope' => 'person', 'person_id' => $pid], pfd_clean($p['death'] ?? '', 120), '', $events);
                }
                $r = pfd_add($pdo, $id, [$pid], pfd_clean($p['note'] ?? '', 2000), is_array($d['origin'] ?? null) ? $d['origin'] : []); $added = [...$added, ...$r['added']];
            }
            if (!$made && !$added) { throw new LcndaBadInput(i18n_t('Écris au moins un nom, ou choisis quelqu’un.')); }
            $out += ['made' => $made, 'added' => $added];
            if ($added) { $undo[] = ['op' => 'take', 'id' => $id, 'persons' => $added]; } if ($made) { $undo[] = ['op' => 'unpeople', 'made' => $made]; }
            break;
        case 'unpeople': // ↶ les fiches créées à l'instant (à la corbeille, comme toute fiche supprimée)
            $n = 0; foreach (array_slice(array_map('intval', (array) ($d['made'] ?? [])), 0, 200) as $p) { if ($p > 0 && person_exists($pdo, $p)) { delete_person($pdo, ['id' => $p]); $n++; } } $out['removed'] = $n;
            break;
        case 'undo':
            $n = 0;
            foreach (array_slice(is_array($d['steps'] ?? null) ? $d['steps'] : [], 0, 500) as $st) { if (is_array($st) && in_array($st['op'] ?? '', ['delete', 'edit', 'move', 'restore', 'take', 'put', 'note', 'order', 'unpeople', 'basket_drop', 'basket_back', 'basket_out'], true)) { $r = pfd_write($pdo, $st); $undo = [...($r['undo'] ?? []), ...$undo]; $n++; } }
            $out['steps'] = $n;
            break;
        default: throw new LcndaBadInput(i18n_t('Demande inconnue.'));
    }
    return ['id' => $id, 'undo' => [...$undo, ...pfd_basket_steps([], true)]] + $out;
}

function pfd_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($isWrite && pfd_guest()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne peut être modifié.')); }
        if ($isWrite && $action === 'pfd_write') {
            $own = !$pdo->inTransaction(); if ($own) { $pdo->beginTransaction(); }
            try { $r = pfd_write($pdo, $payload); if ($own) { $pdo->commit(); } } catch (Throwable $e) { if ($own && $pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response($r + ['tree' => pfd_tree($pdo, true)]);
        }
        json_response(match (true) {
            !$isWrite && $action === 'pfd_tree' => pfd_tree($pdo, !empty($_GET['members'])),
            !$isWrite && $action === 'pfd_of' => pfd_of($pdo, safe_int($_GET['person'] ?? 0)),
            !$isWrite && $action === 'pfd_page' => pfd_page($pdo, $_GET),
            !$isWrite && $action === 'pfd_trash' => pfd_trash($pdo),
            default => throw new LcndaBadInput(i18n_t('Demande inconnue.')),
        });
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}
