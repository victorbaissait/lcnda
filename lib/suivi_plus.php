<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🐾 Suivi des animaux, six nouveautés (maquette approuvée docs/design/suivi-animaux-plus.html) :
 *  🐣 naissance prévue (rappel dans ⏰ Rappels), 🧬 accouplement simulé (les ancêtres ; le calcul de Wright reste celui du
 *  pedigree, heritage-pets.js), 💶 dépenses par animal (euro, partage à parts égales), 🐝 ruches (visites, reine, essaims,
 *  récoltes), 🌾 pâtures et transhumance (parcelles = sites de suivi « parcelle », qui est où depuis quand, estive),
 *  🥕 plan de ration (versions datées ; le vieux texte « Alimentation » reste dans la fiche).
 * Lu par suivi_get (op=plus_*) et écrit par suivi_write (lib/suivi.php) ; tables créées ici à la demande (pas de migration).
 * Supprimer : la ligne entière gardée au journal ; « ↶ Annuler » (op plus_restore) la remet.
 */

const SP_TABLES = ['animal_expense' => 'animal_expenses', 'hive_visit' => 'hive_visits', 'hive_queen' => 'hive_queens', 'hive_harvest' => 'hive_harvests',
    'hive_swarm' => 'hive_swarms', 'ration' => 'animal_rations', 'pasture_move' => 'pasture_moves', 'transhumance' => 'transhumances'];
const SP_PET_TABLES = ['animal_expenses', 'hive_visits', 'hive_queens', 'hive_harvests', 'hive_swarms', 'animal_rations', 'pasture_moves'];

function suivi_plus_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $ts = "created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP";
    $pdo->exec("CREATE TABLE IF NOT EXISTS animal_expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, ex_date TEXT NOT NULL DEFAULT '', ex_iso TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT 'other', amount_cents INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', health_id INTEGER, share_key TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_animal_expenses_pet ON animal_expenses(pet_id, ex_iso)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS hive_visits (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, v_date TEXT NOT NULL DEFAULT '', v_iso TEXT NOT NULL DEFAULT '',
        brood TEXT NOT NULL DEFAULT '', brood_frames INTEGER, reserves TEXT NOT NULL DEFAULT '', reserves_kg REAL, mood TEXT NOT NULL DEFAULT '', queen_seen INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS hive_queens (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, year INTEGER, marked INTEGER NOT NULL DEFAULT 1, origin TEXT NOT NULL DEFAULT '',
        introduced TEXT NOT NULL DEFAULT '', ended TEXT NOT NULL DEFAULT '', end_reason TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS hive_harvests (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, h_date TEXT NOT NULL DEFAULT '', h_iso TEXT NOT NULL DEFAULT '',
        kg REAL, season TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS hive_swarms (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, s_date TEXT NOT NULL DEFAULT '', s_iso TEXT NOT NULL DEFAULT '',
        child_id INTEGER, child_name TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS animal_rations (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER, group_id INTEGER, r_date TEXT NOT NULL DEFAULT '', r_iso TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL DEFAULT '', lines_json TEXT NOT NULL DEFAULT '[]', from_text INTEGER NOT NULL DEFAULT 0, $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS pasture_meta (site_id INTEGER PRIMARY KEY, rotate_days INTEGER NOT NULL DEFAULT 21, area_manual INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS pasture_moves (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL, group_id INTEGER, pet_id INTEGER, start_date TEXT NOT NULL DEFAULT '',
        start_iso TEXT NOT NULL DEFAULT '', end_date TEXT NOT NULL DEFAULT '', end_iso TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS transhumances (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', group_id INTEGER, site_id INTEGER, up_date TEXT NOT NULL DEFAULT '',
        up_iso TEXT NOT NULL DEFAULT '', down_date TEXT NOT NULL DEFAULT '', down_iso TEXT NOT NULL DEFAULT '', heads INTEGER, steps_json TEXT NOT NULL DEFAULT '[]', same_back INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS suivi_plus_reminders (rkey TEXT PRIMARY KEY, reminder_id INTEGER NOT NULL)");
}

/* ───────────── petites aides ───────────── */
function sp_iso(string $t): string { $i = suivi_iso($t); return preg_match('/^\d{4}-\d{2}-\d{2}$/', $i) ? $i : $i; }
function sp_need_date(mixed $v, string $msg): string { $d = suivi_txt($v, 60); if ($d === '') { throw new RuntimeException($msg); } return $d; }
function sp_row(PDO $pdo, string $table, int $id): ?array
{
    if (!in_array($table, SP_TABLES, true)) { return null; }
    $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}
function sp_group_ok(PDO $pdo, int $id): ?int
{
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT 1 FROM animal_groups WHERE id=?'); $s->execute([$id]); return $s->fetchColumn() ? $id : null;
}
function sp_site_ok(PDO $pdo, int $id): ?int
{
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT 1 FROM track_sites WHERE id=?'); $s->execute([$id]); return $s->fetchColumn() ? $id : null;
}
/** Les noms des animaux (pour les listes de tous les animaux) */
function sp_pet_titles(PDO $pdo, array $ids): array
{
    $out = [];
    foreach (array_unique(array_filter(array_map('intval', $ids))) as $id) {
        $r = function_exists('pet_row') ? pet_row($pdo, $id) : null; if (!$r) { continue; }
        $d = $r['d'];
        $who = trim((string) ($d['affix'] ?? '')) ?: trim((string) ($d['breeder'] ?? '')) ?: trim((string) (($d['owners'][0]['name'] ?? '')));
        $out[$id] = ['id' => $id, 'title' => pet_title($d), 'species' => (string) ($d['species'] ?? ''), 'sex' => (string) ($d['sex'] ?? ''), 'deceased' => !empty($d['deceased']), 'breed' => (string) ($d['breed'] ?? ''), 'who' => $who];
    }
    return $out;
}

function sp_expense_out(array $r): array
{
    return ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'date' => (string) $r['ex_date'], 'iso' => (string) $r['ex_iso'], 'category' => (string) $r['category'], 'amount_cents' => (int) $r['amount_cents'],
        'note' => (string) $r['note'], 'health_id' => $r['health_id'] ? (int) $r['health_id'] : null, 'share_key' => (string) $r['share_key']];
}
function sp_ration_out(array $r): array
{
    return ['id' => (int) $r['id'], 'pet_id' => $r['pet_id'] ? (int) $r['pet_id'] : null, 'group_id' => $r['group_id'] ? (int) $r['group_id'] : null, 'date' => (string) $r['r_date'], 'iso' => (string) $r['r_iso'],
        'label' => (string) $r['label'], 'lines' => json_decode((string) $r['lines_json'], true) ?: [], 'from_text' => (bool) $r['from_text']];
}
function sp_move_out(array $m): array
{
    return ['id' => (int) $m['id'], 'site_id' => (int) $m['site_id'], 'group_id' => $m['group_id'] ? (int) $m['group_id'] : null, 'pet_id' => $m['pet_id'] ? (int) $m['pet_id'] : null,
        'start_date' => (string) $m['start_date'], 'start_iso' => (string) $m['start_iso'], 'end_date' => (string) $m['end_date'], 'end_iso' => (string) $m['end_iso'], 'note' => (string) $m['note']];
}

/* ───────────── lecture ───────────── */
function suivi_plus_get(PDO $pdo, string $op, array $get): array
{
    // 💶 les dépenses sont lues à l'ouverture de l'app : sans table (aucune dépense encore notée), rien à créer pour lire
    if ($op === 'plus_expenses' && !db_table_exists($pdo, 'animal_expenses')) { return ['expenses' => [], 'pets' => (object) [], 'care' => (object) []]; }
    if ($op === 'plus_pastures' && !(function_exists('suivi_read_ready') ? suivi_read_ready($pdo) : db_table_exists($pdo, 'track_sites'))) { return ['parcels' => [], 'moves' => [], 'groups' => [], 'pets' => (object) [], 'transhumances' => []]; }
    if ($op === 'plus_pastures' && !db_table_exists($pdo, 'pasture_moves')) { return sp_pastures($pdo); } // 🌾 les parcelles et les troupeaux, sans les tables encore vides
    // une lecture n'écrit jamais : suivi_plus_schema (CREATE TABLE) seulement dans suivi_plus_write ; une table absente se lit vide
    if ($op === 'plus_expenses' && !db_table_exists($pdo, 'animal_health')) { return ['expenses' => [], 'pets' => (object) [], 'care' => (object) []]; }
    return match ($op) {
        'plus_animal' => sp_animal($pdo, safe_int($get['id'] ?? 0)),
        'plus_expenses' => sp_expenses_all($pdo),
        'plus_pastures' => sp_pastures($pdo),
        'plus_mating' => sp_mating($pdo, safe_int($get['dam'] ?? 0), array_map('intval', array_filter(explode(',', (string) ($get['sires'] ?? '')))), !empty($get['all'])),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

function sp_animal(PDO $pdo, int $id): array
{
    suivi_need_pet($pdo, $id);
    $q = static function (string $sql, array $p) use ($pdo): array {
        preg_match_all('/\b(?:FROM|JOIN)\s+([a-z_]+)/i', $sql, $m); // une table pas encore créée (rien de noté) : rien à lire
        foreach ($m[1] as $t) { if (!db_table_exists($pdo, $t)) { return []; } }
        $s = $pdo->prepare($sql); $s->execute($p); return $s->fetchAll(PDO::FETCH_ASSOC);
    };
    $groups = array_map('intval', array_column($q("SELECT group_id FROM animal_memberships WHERE pet_id=? AND end_date=''", [$id]), 'group_id'));
    $in = $groups ? implode(',', $groups) : '0';
    $moves = $q("SELECT * FROM pasture_moves WHERE pet_id=? OR group_id IN ($in) ORDER BY start_iso, id", [$id]);
    $sites = []; foreach ($q("SELECT id, name, area_ha FROM track_sites WHERE id IN (SELECT site_id FROM pasture_moves WHERE pet_id=? OR group_id IN ($in))", [$id]) as $s) { $sites[(int) $s['id']] = ['id' => (int) $s['id'], 'name' => (string) $s['name']]; }
    $swarms = $q('SELECT * FROM hive_swarms WHERE pet_id=? OR child_id=? ORDER BY s_iso, id', [$id, $id]);
    $kin = sp_pet_titles($pdo, array_merge(array_column($swarms, 'pet_id'), array_column($swarms, 'child_id')));
    return ['id' => $id,
        'expenses' => array_map('sp_expense_out', $q('SELECT * FROM animal_expenses WHERE pet_id=? ORDER BY ex_iso DESC, id DESC', [$id])),
        'visits' => array_map(static fn($v) => ['id' => (int) $v['id'], 'date' => (string) $v['v_date'], 'iso' => (string) $v['v_iso'], 'brood' => (string) $v['brood'], 'brood_frames' => $v['brood_frames'] !== null ? (int) $v['brood_frames'] : null,
            'reserves' => (string) $v['reserves'], 'reserves_kg' => $v['reserves_kg'] !== null ? (float) $v['reserves_kg'] : null, 'mood' => (string) $v['mood'], 'queen_seen' => (bool) $v['queen_seen'], 'note' => (string) $v['note']], $q('SELECT * FROM hive_visits WHERE pet_id=? ORDER BY v_iso DESC, id DESC', [$id])),
        'queens' => array_map(static fn($r) => ['id' => (int) $r['id'], 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'marked' => (bool) $r['marked'], 'origin' => (string) $r['origin'], 'introduced' => (string) $r['introduced'], 'ended' => (string) $r['ended'], 'end_reason' => (string) $r['end_reason'], 'note' => (string) $r['note']], $q('SELECT * FROM hive_queens WHERE pet_id=? ORDER BY (ended=\'\') , year, id', [$id])),
        'harvests' => array_map(static fn($r) => ['id' => (int) $r['id'], 'date' => (string) $r['h_date'], 'iso' => (string) $r['h_iso'], 'kg' => $r['kg'] !== null ? (float) $r['kg'] : null, 'season' => (string) $r['season'], 'note' => (string) $r['note']], $q('SELECT * FROM hive_harvests WHERE pet_id=? ORDER BY h_iso, id', [$id])),
        'swarms' => array_map(static fn($r) => ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'mother' => $kin[(int) $r['pet_id']]['title'] ?? '', 'date' => (string) $r['s_date'], 'iso' => (string) $r['s_iso'], 'child_id' => $r['child_id'] ? (int) $r['child_id'] : null, 'child' => $r['child_id'] ? ($kin[(int) $r['child_id']]['title'] ?? (string) $r['child_name']) : (string) $r['child_name'], 'note' => (string) $r['note']], $swarms),
        'rations' => array_map('sp_ration_out', $q('SELECT * FROM animal_rations WHERE pet_id=? ORDER BY r_iso, id', [$id])),
        'moves' => array_map(static fn($m) => sp_move_out($m) + ['site' => $sites[(int) $m['site_id']]['name'] ?? ''], $moves),
        'reminders' => (object) (sp_reminders($pdo, 'birth:' . $id . ':') + sp_reminders($pdo, 'treat:' . $id . ':')),
    ];
}

function sp_expenses_all(PDO $pdo): array
{
    $rows = $pdo->query('SELECT * FROM animal_expenses ORDER BY ex_iso DESC, id DESC LIMIT 20000')->fetchAll(PDO::FETCH_ASSOC);
    $h = []; foreach ($pdo->query("SELECT id, ev_date, what_text FROM animal_health WHERE id IN (SELECT health_id FROM animal_expenses WHERE health_id IS NOT NULL)") as $r) { $h[(int) $r['id']] = trim($r['ev_date'] . ' ' . $r['what_text']); }
    return ['expenses' => array_map('sp_expense_out', $rows), 'pets' => (object) sp_pet_titles($pdo, array_column($rows, 'pet_id')), 'care' => (object) $h];
}

function sp_pastures(PDO $pdo): array
{
    $meta = []; if (db_table_exists($pdo, 'pasture_meta')) foreach ($pdo->query('SELECT * FROM pasture_meta') as $m) { $meta[(int) $m['site_id']] = $m; }
    $parcels = [];
    foreach ($pdo->query("SELECT * FROM track_sites WHERE kind='parcelle' ORDER BY name COLLATE NOCASE") as $s) {
        $o = suivi_site_out($s); $m = $meta[$o['id']] ?? null;
        $parcels[] = $o + ['rotate_days' => $m ? (int) $m['rotate_days'] : 21, 'area_manual' => $m ? (bool) $m['area_manual'] : false];
    }
    $moves = db_table_exists($pdo, 'pasture_moves') ? array_map('sp_move_out', $pdo->query('SELECT * FROM pasture_moves ORDER BY start_iso, id')->fetchAll(PDO::FETCH_ASSOC)) : [];
    $groups = [];
    foreach ($pdo->query("SELECT g.id, g.name, g.kind, (SELECT count(*) FROM animal_memberships m WHERE m.group_id=g.id AND m.end_date='') AS n FROM animal_groups g ORDER BY g.name COLLATE NOCASE") as $g) { $groups[] = ['id' => (int) $g['id'], 'name' => (string) $g['name'], 'kind' => (string) $g['kind'], 'n' => (int) $g['n']]; }
    $places = [];
    $trans = [];
    if (db_table_exists($pdo, 'transhumances')) foreach ($pdo->query('SELECT * FROM transhumances ORDER BY up_iso DESC, id DESC') as $t) {
        $steps = json_decode((string) $t['steps_json'], true) ?: [];
        foreach ($steps as $st) { if (!empty($st['place_id'])) { $places[] = (int) $st['place_id']; } }
        $trans[] = ['id' => (int) $t['id'], 'name' => (string) $t['name'], 'group_id' => $t['group_id'] ? (int) $t['group_id'] : null, 'site_id' => $t['site_id'] ? (int) $t['site_id'] : null, 'up_date' => (string) $t['up_date'], 'up_iso' => (string) $t['up_iso'],
            'down_date' => (string) $t['down_date'], 'down_iso' => (string) $t['down_iso'], 'heads' => $t['heads'] !== null ? (int) $t['heads'] : null, 'steps' => $steps, 'same_back' => (bool) $t['same_back'], 'note' => (string) $t['note']];
    }
    $pl = $places ? suivi_places($pdo, $places) : [];
    foreach ($trans as &$t) { foreach ($t['steps'] as &$st) { $p = !empty($st['place_id']) ? ($pl[(int) $st['place_id']] ?? null) : null; $st['lat'] = $p['lat'] ?? null; $st['lon'] = $p['lon'] ?? null; } unset($st); } unset($t);
    return ['parcels' => $parcels, 'moves' => $moves, 'groups' => $groups, 'pets' => (object) sp_pet_titles($pdo, array_column($moves, 'pet_id')), 'transhumances' => $trans];
}

/** 🧬 Les ancêtres de la femelle et des mâles (4 générations au-dessus de chacun : 5 pour le futur petit), et les mâles vivants de l'espèce */
function sp_mating(PDO $pdo, int $dam, array $sires, bool $all): array
{
    suivi_need_pet($pdo, $dam);
    $damRow = pet_row($pdo, $dam); $sp = (string) ($damRow['d']['species'] ?? '');
    $anc = pet_ancestors($pdo, $dam, 4);
    $sires = array_slice(array_values(array_unique(array_filter($sires, static fn($x) => $x > 0 && $x !== $dam))), 0, 12);
    foreach ($sires as $s) { if (suivi_pet_exists($pdo, $s)) { $anc += pet_ancestors($pdo, $s, 4); } }
    $males = [];
    if ($all) {
        foreach (pets_list($pdo, ['species' => $sp]) as $p) { if ($p['sex'] === 'M' && !$p['deceased'] && (int) $p['id'] !== $dam) { $males[] = ['id' => (int) $p['id'], 'title' => $p['title'], 'breed' => $p['breed']]; } }
        $males = array_slice($males, 0, 40);
        foreach ($males as $m) { if (!isset($anc[$m['id']])) { $anc += pet_ancestors($pdo, $m['id'], 4); } }
    }
    return ['dam' => $dam, 'species' => $sp, 'ancestors' => (object) $anc, 'males' => $males];
}

/* ───────────── écriture ───────────── */
function suivi_plus_write(PDO $pdo, string $op, array $d): array
{
    suivi_plus_schema($pdo);
    return match ($op) {
        'expense_save' => sp_expense_save($pdo, $d),
        'ration_save' => sp_ration_save($pdo, $d),
        'hive_visit_save' => sp_hive_visit_save($pdo, $d),
        'hive_queen_save' => sp_hive_queen_save($pdo, $d),
        'hive_harvest_save' => sp_hive_harvest_save($pdo, $d),
        'hive_swarm_save' => sp_hive_swarm_save($pdo, $d),
        'parcel_save' => sp_parcel_save($pdo, $d),
        'move_save' => sp_move_save($pdo, $d),
        'move_undo' => sp_move_undo($pdo, $d),
        'trans_save' => sp_trans_save($pdo, $d),
        'remind_set' => sp_remind_set($pdo, $d),
        'remind_clear' => sp_remind_clear($pdo, $d),
        'plus_delete' => sp_delete($pdo, $d),
        'plus_restore' => sp_restore($pdo, $d),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

/** 💶 Une dépense ; pour plusieurs animaux (pet_ids), le montant partagé à parts égales (une ligne chacun, même share_key) */
function sp_expense_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $date = sp_need_date($d['date'] ?? '', 'Donne la date de la dépense.');
    $raw = is_scalar($d['amount'] ?? null) ? (string) $d['amount'] : '';
    $s = str_replace([' ', "\u{a0}", "\u{202f}", '€'], '', $raw); $s = preg_replace('/,(\d{1,2})$/', '.$1', $s); $s = str_replace(',', '.', (string) $s);
    if (!preg_match('/^\d{1,9}(\.\d{0,2})?$/', (string) $s)) { throw new RuntimeException('Donne un montant (ex. 42,50).'); }
    $total = (int) round((float) $s * 100);
    $cat = suivi_txt($d['category'] ?? 'other', 60); if (!preg_match('/^(veto|food|gear|insurance|other|c_[a-z0-9_-]{1,30})$/', $cat)) { $cat = 'other'; }
    $health = safe_int($d['health_id'] ?? 0);
    if ($health) { $h = $pdo->prepare('SELECT 1 FROM animal_health WHERE id=?'); $h->execute([$health]); if (!$h->fetchColumn()) { $health = 0; } }
    $note = suivi_txt($d['note'] ?? '', 100000);
    if ($id) {
        $before = sp_row($pdo, 'animal_expenses', $id); if (!$before) { throw new RuntimeException('Dépense introuvable.'); }
        $pdo->prepare('UPDATE animal_expenses SET ex_date=?, ex_iso=?, category=?, amount_cents=?, note=?, health_id=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$date, sp_iso($date), $cat, $total, $note, $health ?: null, $id]);
        log_change($pdo, 'animal_expense', $id, 'update', 'Dépense modifiée (' . $date . ')', $before);
        return ['ids' => [$id]];
    }
    $pets = array_values(array_unique(array_filter(array_map('intval', is_array($d['pet_ids'] ?? null) ? $d['pet_ids'] : [safe_int($d['pet_id'] ?? 0)]))));
    if (!$pets) { throw new RuntimeException('Choisis l’animal.'); }
    if (count($pets) > 500) { throw new RuntimeException('Trop d’animaux d’un coup (500 au plus).'); }
    foreach ($pets as $p) { suivi_need_pet($pdo, $p); }
    $n = count($pets); $base = intdiv($total, $n); $rest = $total - $base * $n;
    $key = $n > 1 ? bin2hex(random_bytes(6)) : '';
    $ins = $pdo->prepare('INSERT INTO animal_expenses(pet_id, ex_date, ex_iso, category, amount_cents, note, health_id, share_key) VALUES(?,?,?,?,?,?,?,?)');
    $ids = [];
    foreach ($pets as $i => $p) { $ins->execute([$p, $date, sp_iso($date), $cat, $base + ($i < $rest ? 1 : 0), $note, $health ?: null, $key]); $ids[] = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'animal_expense', $ids[0], 'create', 'Dépense ajoutée (' . $date . ')');
    return ['ids' => $ids, 'share_key' => $key];
}

/** 🥕 Une ration (une version datée) : lignes aliment, quantité, unité, moment (Matin, Midi, Soir, Toute la journée) */
function sp_clean_lines(mixed $v): array
{
    $out = [];
    foreach (array_slice(is_array($v) ? $v : [], 0, 60) as $l) {
        if (!is_array($l)) { continue; }
        $food = suivi_txt($l['food'] ?? '', 120); if ($food === '') { continue; }
        $m = (string) ($l['moment'] ?? ''); if (!in_array($m, ['', 'matin', 'midi', 'soir', 'jour'], true)) { $m = ''; }
        $out[] = ['food' => $food, 'qty' => suivi_txt($l['qty'] ?? '', 30), 'unit' => suivi_txt($l['unit'] ?? '', 20), 'moment' => $m];
    }
    return $out;
}
function sp_ration_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pet = safe_int($d['pet_id'] ?? 0); $group = safe_int($d['group_id'] ?? 0);
    if ($pet) { suivi_need_pet($pdo, $pet); } elseif (!sp_group_ok($pdo, $group)) { throw new RuntimeException('Choisis l’animal ou le groupe.'); }
    $date = sp_need_date($d['date'] ?? '', 'Donne la date de la ration.');
    $lines = sp_clean_lines($d['lines'] ?? []);
    $vals = [$pet ?: null, $pet ? null : $group, $date, sp_iso($date), suivi_txt($d['label'] ?? '', 160), json_encode($lines, JSON_UNESCAPED_UNICODE), !empty($d['from_text']) ? 1 : 0];
    if ($id) {
        $before = sp_row($pdo, 'animal_rations', $id); if (!$before) { throw new RuntimeException('Ration introuvable.'); }
        $pdo->prepare('UPDATE animal_rations SET pet_id=?, group_id=?, r_date=?, r_iso=?, label=?, lines_json=?, from_text=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'ration', $id, 'update', 'Ration modifiée (' . $date . ')', $before);
    } else {
        $pdo->prepare('INSERT INTO animal_rations(pet_id, group_id, r_date, r_iso, label, lines_json, from_text) VALUES(?,?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId();
        log_change($pdo, 'ration', $id, 'create', 'Ration ajoutée (' . $date . ')');
    }
    return ['id' => $id, 'lines' => $lines];
}

function sp_hive_visit_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pet = safe_int($d['pet_id'] ?? 0); suivi_need_pet($pdo, $pet);
    $date = sp_need_date($d['date'] ?? '', 'Donne la date de la visite.');
    $frames = $d['brood_frames'] ?? null; $frames = $frames === null || $frames === '' ? null : max(0, min(60, (int) $frames));
    $vals = [$pet, $date, sp_iso($date), suivi_txt($d['brood'] ?? '', 60), $frames, suivi_txt($d['reserves'] ?? '', 60), suivi_float($d['reserves_kg'] ?? null, 0, 500), suivi_txt($d['mood'] ?? '', 60), !empty($d['queen_seen']) ? 1 : 0, suivi_txt($d['note'] ?? '', 100000)];
    if ($id) {
        $before = sp_row($pdo, 'hive_visits', $id); if (!$before) { throw new RuntimeException('Visite introuvable.'); }
        $pdo->prepare('UPDATE hive_visits SET pet_id=?, v_date=?, v_iso=?, brood=?, brood_frames=?, reserves=?, reserves_kg=?, mood=?, queen_seen=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'hive_visit', $id, 'update', 'Visite de ruche modifiée (' . $date . ')', $before);
    } else {
        $pdo->prepare('INSERT INTO hive_visits(pet_id, v_date, v_iso, brood, brood_frames, reserves, reserves_kg, mood, queen_seen, note) VALUES(?,?,?,?,?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId(); log_change($pdo, 'hive_visit', $id, 'create', 'Visite de ruche (' . $date . ')');
    }
    return ['id' => $id];
}

/** 👑 La reine : une nouvelle reine termine la précédente (« remplacée ») */
function sp_hive_queen_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pet = safe_int($d['pet_id'] ?? 0); suivi_need_pet($pdo, $pet);
    $year = safe_int($d['year'] ?? 0); $year = $year >= 1900 && $year <= 2200 ? $year : null;
    $vals = [$pet, $year, empty($d['unmarked']) ? 1 : 0, suivi_txt($d['origin'] ?? '', 300), suivi_txt($d['introduced'] ?? '', 60), suivi_txt($d['ended'] ?? '', 60), suivi_txt($d['end_reason'] ?? '', 120), suivi_txt($d['note'] ?? '', 100000)];
    if ($id) {
        $before = sp_row($pdo, 'hive_queens', $id); if (!$before) { throw new RuntimeException('Reine introuvable.'); }
        $pdo->prepare('UPDATE hive_queens SET pet_id=?, year=?, marked=?, origin=?, introduced=?, ended=?, end_reason=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'hive_queen', $id, 'update', 'Reine modifiée', $before);
    } else {
        $pdo->prepare("UPDATE hive_queens SET ended=?, end_reason=CASE WHEN end_reason='' THEN 'remplacée' ELSE end_reason END WHERE pet_id=? AND ended=''")->execute([$vals[4] !== '' ? $vals[4] : (string) ($year ?? date_ici('Y')), $pet]);
        $pdo->prepare('INSERT INTO hive_queens(pet_id, year, marked, origin, introduced, ended, end_reason, note) VALUES(?,?,?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId(); log_change($pdo, 'hive_queen', $id, 'create', 'Nouvelle reine');
    }
    return ['id' => $id];
}

function sp_hive_harvest_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pet = safe_int($d['pet_id'] ?? 0); suivi_need_pet($pdo, $pet);
    $date = sp_need_date($d['date'] ?? '', 'Donne la date de la récolte.');
    $kg = suivi_float(is_scalar($d['kg'] ?? null) ? str_replace(',', '.', (string) $d['kg']) : null, 0, 1000);
    if ($kg === null) { throw new RuntimeException('Donne le poids récolté (kg).'); }
    $vals = [$pet, $date, sp_iso($date), $kg, suivi_txt($d['season'] ?? '', 60), suivi_txt($d['note'] ?? '', 100000)];
    if ($id) {
        $before = sp_row($pdo, 'hive_harvests', $id); if (!$before) { throw new RuntimeException('Récolte introuvable.'); }
        $pdo->prepare('UPDATE hive_harvests SET pet_id=?, h_date=?, h_iso=?, kg=?, season=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'hive_harvest', $id, 'update', 'Récolte modifiée (' . $date . ')', $before);
    } else {
        $pdo->prepare('INSERT INTO hive_harvests(pet_id, h_date, h_iso, kg, season, note) VALUES(?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId(); log_change($pdo, 'hive_harvest', $id, 'create', 'Récolte de miel (' . $date . ')');
    }
    return ['id' => $id];
}

/** 🌀 Un essaim : la ruche mère, la date, la ruche fille (une fiche existante, ou une nouvelle fiche « ruche » créée ici) */
function sp_hive_swarm_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $pet = safe_int($d['pet_id'] ?? 0); suivi_need_pet($pdo, $pet);
    $date = sp_need_date($d['date'] ?? '', 'Donne la date de l’essaim.');
    $child = safe_int($d['child_id'] ?? 0); $name = suivi_txt($d['child_name'] ?? '', 120);
    if ($child && !suivi_pet_exists($pdo, $child)) { $child = 0; }
    if (!$child && $name !== '' && !empty($d['create_child'])) { $child = (int) suivi_create_animal($pdo, ['name' => $name, 'species' => 'abeilles'])['id']; }
    $vals = [$pet, $date, sp_iso($date), $child ?: null, $name, suivi_txt($d['note'] ?? '', 100000)];
    if ($id) {
        $before = sp_row($pdo, 'hive_swarms', $id); if (!$before) { throw new RuntimeException('Essaim introuvable.'); }
        $pdo->prepare('UPDATE hive_swarms SET pet_id=?, s_date=?, s_iso=?, child_id=?, child_name=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'hive_swarm', $id, 'update', 'Essaim modifié', $before);
    } else {
        $pdo->prepare('INSERT INTO hive_swarms(pet_id, s_date, s_iso, child_id, child_name, note) VALUES(?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId(); log_change($pdo, 'hive_swarm', $id, 'create', 'Essaim (' . $date . ')');
    }
    return ['id' => $id, 'child_id' => $child ?: null];
}

/** 🌾 Une parcelle : un site de suivi du genre « parcelle » (contour, surface), plus sa durée de rotation */
function sp_parcel_save(PDO $pdo, array $d): array
{
    $outline = suivi_clean_outline($d['outline'] ?? null);
    $lat = $lon = null;
    if ($outline) { $lat = array_sum(array_column($outline, 0)) / count($outline); $lon = array_sum(array_column($outline, 1)) / count($outline); }
    $id = safe_int($d['id'] ?? 0);
    $keep = $id ? suivi_row($pdo, 'track_sites', $id) : null;
    $r = suivi_save_site($pdo, ['id' => $id, 'name' => $d['name'] ?? '', 'kind' => 'parcelle', 'place_id' => $keep['place_id'] ?? 0, 'lat' => $lat ?? ($keep['lat'] ?? null), 'lon' => $lon ?? ($keep['lon'] ?? null),
        'area_ha' => $d['area_ha'] ?? null, 'since' => $keep['since'] ?? '', 'outline' => $outline ?: (json_decode((string) ($keep['outline_json'] ?? ''), true) ?: []), 'note' => $d['note'] ?? ($keep['note'] ?? '')]);
    $days = max(1, min(400, safe_int($d['rotate_days'] ?? 21) ?: 21));
    $pdo->prepare('INSERT INTO pasture_meta(site_id, rotate_days, area_manual) VALUES(?,?,?) ON CONFLICT(site_id) DO UPDATE SET rotate_days=excluded.rotate_days, area_manual=excluded.area_manual')->execute([$r['id'], $days, !empty($d['area_manual']) ? 1 : 0]);
    return $r;
}

/** Un déplacement : le groupe entier (ou un animal) quitte sa parcelle ce jour-là et entre dans la nouvelle */
function sp_move_save(PDO $pdo, array $d): array
{
    $site = sp_site_ok($pdo, safe_int($d['site_id'] ?? 0)); if (!$site) { throw new RuntimeException('Choisis la parcelle.'); }
    $group = sp_group_ok($pdo, safe_int($d['group_id'] ?? 0)); $pet = safe_int($d['pet_id'] ?? 0);
    if (!$group) { if (!suivi_pet_exists($pdo, $pet)) { throw new RuntimeException('Choisis le groupe ou l’animal.'); } } else { $pet = 0; }
    $date = sp_need_date($d['date'] ?? '', 'Donne la date du déplacement.'); $iso = sp_iso($date);
    $s = $pdo->prepare($group ? "SELECT * FROM pasture_moves WHERE group_id=? AND end_iso='' AND end_date=''" : "SELECT * FROM pasture_moves WHERE pet_id=? AND end_iso='' AND end_date=''"); $s->execute([$group ?: $pet]);
    $closed = [];
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $m) { $pdo->prepare('UPDATE pasture_moves SET end_date=?, end_iso=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$date, $iso, (int) $m['id']]); $closed[] = (int) $m['id']; }
    $pdo->prepare('INSERT INTO pasture_moves(site_id, group_id, pet_id, start_date, start_iso, note) VALUES(?,?,?,?,?,?)')->execute([$site, $group, $pet ?: null, $date, $iso, suivi_txt($d['note'] ?? '', 100000)]);
    $id = (int) $pdo->lastInsertId();
    log_change($pdo, 'pasture_move', $id, 'create', 'Changement de parcelle (' . $date . ')');
    return ['id' => $id, 'closed' => $closed];
}
/** ↶ Annuler un déplacement : il part, et ceux qu'il avait fermés sont rouverts */
function sp_move_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $row = sp_row($pdo, 'pasture_moves', $id); if (!$row) { throw new RuntimeException('Déjà annulé.'); }
    $pdo->prepare('DELETE FROM pasture_moves WHERE id=?')->execute([$id]);
    foreach (array_slice(array_map('intval', is_array($d['closed'] ?? null) ? $d['closed'] : []), 0, 200) as $c) { $pdo->prepare("UPDATE pasture_moves SET end_date='', end_iso='' WHERE id=? AND end_iso=?")->execute([$c, $row['start_iso']]); }
    log_change($pdo, 'pasture_move', $id, 'delete', 'Changement de parcelle annulé', $row);
    return ['id' => $id];
}

/** ⛰ Une estive : montée, descente, troupeau, estive (site), étapes horaires (lieu facultatif pour la carte) */
function sp_trans_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    $up = sp_need_date($d['up_date'] ?? '', 'Donne la date de la montée.'); $down = suivi_txt($d['down_date'] ?? '', 60);
    $steps = [];
    foreach (array_slice(is_array($d['steps'] ?? null) ? $d['steps'] : [], 0, 40) as $st) {
        if (!is_array($st)) { continue; } $n = suivi_txt($st['name'] ?? '', 160); if ($n === '') { continue; }
        $steps[] = ['name' => $n, 'time' => suivi_time($st['time'] ?? ''), 'place_id' => suivi_place_ok($pdo, $st['place_id'] ?? 0)];
    }
    $heads = $d['heads'] ?? null; $heads = $heads === null || $heads === '' ? null : max(0, min(1000000, (int) $heads));
    $vals = [suivi_txt($d['name'] ?? '', 160), sp_group_ok($pdo, safe_int($d['group_id'] ?? 0)), sp_site_ok($pdo, safe_int($d['site_id'] ?? 0)), $up, sp_iso($up), $down, $down !== '' ? sp_iso($down) : '', $heads, json_encode($steps, JSON_UNESCAPED_UNICODE), !empty($d['same_back']) ? 1 : 0, suivi_txt($d['note'] ?? '', 100000)];
    if ($id) {
        $before = sp_row($pdo, 'transhumances', $id); if (!$before) { throw new RuntimeException('Estive introuvable.'); }
        $pdo->prepare('UPDATE transhumances SET name=?, group_id=?, site_id=?, up_date=?, up_iso=?, down_date=?, down_iso=?, heads=?, steps_json=?, same_back=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([...$vals, $id]);
        log_change($pdo, 'transhumance', $id, 'update', 'Estive modifiée', $before);
    } else {
        $pdo->prepare('INSERT INTO transhumances(name, group_id, site_id, up_date, up_iso, down_date, down_iso, heads, steps_json, same_back, note) VALUES(?,?,?,?,?,?,?,?,?,?,?)')->execute($vals);
        $id = (int) $pdo->lastInsertId(); log_change($pdo, 'transhumance', $id, 'create', 'Estive (' . $up . ')');
    }
    return ['id' => $id];
}

/** ⏰ Un rappel tenu par une clé (naissance attendue, rotation, traitement prévu) : créé ou déplacé dans ⏰ Rappels */
function sp_remind_set(PDO $pdo, array $d): array
{
    $key = suivi_txt($d['key'] ?? '', 80); if (!preg_match('/^[a-z]+:[0-9a-z:_-]{1,70}$/', $key)) { throw new RuntimeException('Rappel inconnu.'); }
    $due = suivi_txt($d['due'] ?? '', 10); if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $due)) { throw new RuntimeException('Donne la date du rappel.'); }
    $title = suivi_txt($d['title'] ?? '', 300) ?: 'Rappel'; $notes = suivi_txt($d['notes'] ?? '', 100000);
    $s = $pdo->prepare('SELECT reminder_id FROM suivi_plus_reminders WHERE rkey=?'); $s->execute([$key]); $rid = (int) $s->fetchColumn();
    $exists = $rid ? (int) $pdo->query('SELECT count(*) FROM standalone_reminders WHERE id=' . $rid)->fetchColumn() : 0;
    if ($exists) { $pdo->prepare("UPDATE standalone_reminders SET title=?, notes=?, reminder_due_at=?, reminder_done=0, reminder_done_at='', updated_at=CURRENT_TIMESTAMP WHERE id=?")->execute([$title, $notes, $due, $rid]); }
    else {
        $pdo->prepare("INSERT INTO standalone_reminders(title, notes, reminder_mode, reminder_due_at, reminder_category) VALUES(?,?,'on',?,'Animaux')")->execute([$title, $notes, $due]);
        $rid = (int) $pdo->lastInsertId();
        $pdo->prepare('INSERT INTO suivi_plus_reminders(rkey, reminder_id) VALUES(?,?) ON CONFLICT(rkey) DO UPDATE SET reminder_id=excluded.reminder_id')->execute([$key, $rid]);
    }
    return ['key' => $key, 'reminder_id' => $rid, 'due' => $due];
}
function sp_remind_clear(PDO $pdo, array $d): array
{
    $key = suivi_txt($d['key'] ?? '', 80);
    $s = $pdo->prepare('SELECT reminder_id FROM suivi_plus_reminders WHERE rkey=?'); $s->execute([$key]); $rid = (int) $s->fetchColumn();
    if ($rid) { $pdo->prepare('DELETE FROM standalone_reminders WHERE id=? AND reminder_done=0')->execute([$rid]); }
    $pdo->prepare('DELETE FROM suivi_plus_reminders WHERE rkey=?')->execute([$key]);
    return ['key' => $key, 'cleared' => (bool) $rid];
}
/** Les rappels tenus, pour montrer leur date : clé → date */
function sp_reminders(PDO $pdo, string $prefix): array
{
    if (!db_table_exists($pdo, 'suivi_plus_reminders') || !db_table_exists($pdo, 'standalone_reminders')) { return []; } // pas encore de rappel : rien à lire (jamais créé en lecture)
    $s = $pdo->prepare("SELECT k.rkey, r.reminder_due_at, r.reminder_done FROM suivi_plus_reminders k JOIN standalone_reminders r ON r.id=k.reminder_id WHERE k.rkey LIKE ?"); $s->execute([$prefix . '%']);
    $out = []; foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $out[(string) $r['rkey']] = ['due' => (string) $r['reminder_due_at'], 'done' => (bool) $r['reminder_done']]; }
    return $out;
}

function sp_delete(PDO $pdo, array $d): array
{
    $type = (string) ($d['type'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!isset(SP_TABLES[$type])) { throw new RuntimeException('Rien à supprimer.'); }
    $row = sp_row($pdo, SP_TABLES[$type], $id); if (!$row) { throw new RuntimeException('Déjà supprimé.'); }
    $pdo->prepare('DELETE FROM ' . SP_TABLES[$type] . ' WHERE id=?')->execute([$id]);
    log_change($pdo, $type, $id, 'delete', 'Suppression dans le suivi des animaux', $row);
    return ['type' => $type, 'id' => $id, 'row' => $row];
}
/** ↶ Annuler une suppression : la ligne gardée au journal revient telle quelle */
function sp_restore(PDO $pdo, array $d): array
{
    $type = (string) ($d['type'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!isset(SP_TABLES[$type])) { throw new RuntimeException('Rien à remettre.'); }
    if (sp_row($pdo, SP_TABLES[$type], $id)) { return ['type' => $type, 'id' => $id, 'already' => true]; }
    $s = $pdo->prepare("SELECT before_json FROM change_log WHERE action='delete' AND entity_type=? AND entity_id=? ORDER BY id DESC LIMIT 1"); $s->execute([$type, $id]);
    $row = json_decode((string) $s->fetchColumn(), true);
    if (!is_array($row) || (int) ($row['id'] ?? 0) !== $id) { throw new RuntimeException('Cette suppression n’a pas été trouvée dans le journal.'); }
    $cols = array_column($pdo->query('PRAGMA table_info(' . SP_TABLES[$type] . ')')->fetchAll(), 'name');
    $row = array_intersect_key($row, array_flip($cols));
    $pdo->prepare('INSERT INTO ' . SP_TABLES[$type] . '(' . implode(',', array_keys($row)) . ') VALUES(' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    log_change($pdo, $type, $id, 'restore', 'Suppression annulée (suivi des animaux)');
    return ['type' => $type, 'id' => $id];
}

/** Une fiche d'animal supprimée : ses lignes à lui partent (déjà gardées par pet_trash_snapshot quand il le faut) */
function suivi_plus_forget_pet(PDO $pdo, int $id): void
{
    foreach (SP_PET_TABLES as $t) { try { $pdo->prepare("DELETE FROM {$t} WHERE pet_id=?")->execute([$id]); } catch (Throwable) { /* table pas encore créée */ } }
}
