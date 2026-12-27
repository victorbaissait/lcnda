<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🐾 Suivi des animaux, « encore 20 idées » (maquette validée docs/design/suivi-animaux-complet.html, section 2) :
 *  🐴 maréchal-ferrant et parage · ✂️ toilettage et tonte (poids de la laine) · ⚖️ note d'état corporel · 🧳 préparer un voyage ·
 *  🚑 fiche urgence · 🥚 couveuse · 🗓 calendrier des travaux · 🏠 plan des lieux (déplacements datés) · 🤝 famille d'accueil
 *  (adoptant privé) · 📷 photos de piège photo en lot · 🐄 lots (soin, pesée, déplacement en série) · 🕰 les animaux de la famille
 *  à travers le temps · 📜 les bêtes des ancêtres · 🔔 l'identification à jour · 📖 le livret (fiche à imprimer).
 * Les indices de présence, le son, le croquis, l'alerte chaleur et gel, « comparer » se font dans la page (heritage-suivi-plus2.js)
 * avec les tables du suivi qui existent déjà (animal_observations, animal_health, animal_groups).
 *
 * GET  api.php?action=suivi_plus2&op=…        n'écrit jamais : sans table, des listes vides (db_table_exists).
 * POST api.php?action=suivi_plus2_write {op}   les tables sont créées ici, à la demande (pas de migration), dans une transaction.
 * Supprimer = « deleted=1 » (journal sans le contenu) ; « ↶ Annuler » (op restore) remet deleted=0.
 * Les envois en série (lots, piège photo) gardent une « reçue » (sp2_batches) : « ↶ Annuler » (op batch_undo) les retire.
 * Les rappels passent par ceux du suivi (sp_remind_set / sp_remind_clear, lib/suivi_plus.php : ⏰ Rappels, catégorie Animaux).
 * 🔒 Le nom de l'adoptant (famille d'accueil) : colonne private_text, jamais lue par les listes, l'export CSV, le journal, le
 *    partage du suivi ni les colis ; seulement par op=foster_private, refusée en consultation et aux invités.
 */

const SP2_TABLES = ['care' => 'sp2_care', 'hatch' => 'sp2_hatch', 'task' => 'sp2_tasks', 'plan' => 'sp2_plans', 'foster' => 'sp2_fosters', 'beast' => 'sp2_beasts'];
const SP2_CARE_KINDS = ['hoof', 'groom', 'shear', 'bcs', 'idcheck'];
const SP2_DOC_KINDS = ['travel', 'emergency', 'outdoor'];
const SP2_HATCH_SPECIES = ['poule' => 21, 'caille' => 17, 'cane' => 28, 'oie' => 30, 'dinde' => 28, 'pintade' => 27, 'autre' => 21];
const SP2_FOSTER_OUTCOMES = ['', 'adopte', 'retour', 'transfert', 'deces', 'autre'];

function sp2_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $ts = "deleted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP";
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_care (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, kind TEXT NOT NULL, d_iso TEXT NOT NULL DEFAULT '',
        data_json TEXT NOT NULL DEFAULT '{}', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sp2_care_pet ON sp2_care(pet_id, kind, d_iso)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_docs (pet_id INTEGER NOT NULL, kind TEXT NOT NULL, data_json TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(pet_id, kind))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_hatch (id INTEGER PRIMARY KEY AUTOINCREMENT, species TEXT NOT NULL DEFAULT 'poule', start_iso TEXT NOT NULL DEFAULT '', days INTEGER NOT NULL DEFAULT 21,
        eggs INTEGER, hatched INTEGER, mother_id INTEGER, data_json TEXT NOT NULL DEFAULT '{}', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', month INTEGER NOT NULL DEFAULT 1, day INTEGER NOT NULL DEFAULT 1,
        species TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_plans (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', data_json TEXT NOT NULL DEFAULT '{}', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_place_moves (id INTEGER PRIMARY KEY AUTOINCREMENT, plan_id INTEGER NOT NULL, cell TEXT NOT NULL DEFAULT '', pet_id INTEGER NOT NULL,
        start_iso TEXT NOT NULL DEFAULT '', end_iso TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sp2_place_moves ON sp2_place_moves(plan_id, pet_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_fosters (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER, name TEXT NOT NULL DEFAULT '', species TEXT NOT NULL DEFAULT '',
        arrival_iso TEXT NOT NULL DEFAULT '', departure_iso TEXT NOT NULL DEFAULT '', assoc TEXT NOT NULL DEFAULT '', care TEXT NOT NULL DEFAULT '', outcome TEXT NOT NULL DEFAULT '',
        private_text TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_beasts (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL, act_id INTEGER, year INTEGER, d_text TEXT NOT NULL DEFAULT '',
        species TEXT NOT NULL DEFAULT '', count INTEGER, value TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sp2_beasts_person ON sp2_beasts(person_id)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sp2_batches (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', undo_json TEXT NOT NULL DEFAULT '{}',
        undone INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
}

/* ───────────── petites aides ───────────── */
function sp2_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function sp2_has(PDO $pdo, string $t): bool { return db_table_exists($pdo, $t); }
function sp2_txt(mixed $v, int $max): string { return mb_substr(trim(str_replace("\0", '', (string) (is_scalar($v) ? $v : ''))), 0, $max); }
function sp2_int(mixed $v, int $min, int $max): ?int
{
    if ($v === null || $v === '' || !is_scalar($v) || !is_numeric(str_replace(',', '.', (string) $v))) { return null; }
    return max($min, min($max, (int) round((float) str_replace(',', '.', (string) $v))));
}
function sp2_num(mixed $v, float $min, float $max): ?float
{
    if ($v === null || $v === '' || !is_scalar($v)) { return null; }
    $t = str_replace([',', ' '], ['.', ''], (string) $v);
    return is_numeric($t) ? max($min, min($max, (float) $t)) : null;
}
/** « 2026-03-05 », « 05/03/2026 » → « 2026-03-05 » ; sinon '' (ou une erreur si $need) */
function sp2_iso(mixed $v, bool $need = false, string $msg = 'Donne une date complète (ex. 05/03/2026).'): string
{
    $t = trim((string) (is_scalar($v) ? $v : ''));
    $out = '';
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $t, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { $out = $t; }
    elseif (preg_match('/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/', $t, $m) && checkdate((int) $m[2], (int) $m[1], (int) $m[3])) { $out = sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); }
    if ($out === '' && $need) { throw new RuntimeException($msg); }
    return $out;
}
/** un petit objet JSON propre (textes, nombres, booléens, listes) : 3 niveaux, 200 clés, 2000 signes */
function sp2_clean(mixed $v, int $depth = 0): mixed
{
    if (is_bool($v) || is_int($v) || is_float($v) || $v === null) { return $v; }
    if (is_string($v)) { return mb_substr(str_replace("\0", '', $v), 0, 2000); }
    if (!is_array($v) || $depth > 3) { return null; }
    $out = []; $n = 0;
    foreach ($v as $k => $x) { if (++$n > 200) { break; } $k = is_int($k) ? $k : mb_substr(preg_replace('/[^\w-]/u', '', (string) $k), 0, 40); $out[$k] = sp2_clean($x, $depth + 1); }
    return $out;
}
function sp2_json(mixed $v): string { return json_encode(sp2_clean(is_array($v) ? $v : []), JSON_UNESCAPED_UNICODE) ?: '{}'; }
function sp2_pet_ok(PDO $pdo, mixed $v, bool $need = true): ?int
{
    $id = safe_int($v ?? 0);
    if ($id && suivi_pet_exists($pdo, $id)) { return $id; }
    if ($need) { throw new RuntimeException('Animal introuvable.'); }
    return null;
}
function sp2_row(PDO $pdo, string $table, int $id): ?array
{
    if (!in_array($table, SP2_TABLES, true) || !sp2_has($pdo, $table)) { return null; }
    $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $s->execute([$id]);
    return $s->fetch(PDO::FETCH_ASSOC) ?: null;
}
function sp2_titles(PDO $pdo, array $ids): array { return function_exists('sp_pet_titles') ? sp_pet_titles($pdo, $ids) : []; }
/** ⏰ un rappel tenu par une clé (passe par ceux du suivi : lib/suivi_plus.php) */
function sp2_remind(PDO $pdo, string $key, string $due, string $title, string $notes = ''): ?array
{
    if (!function_exists('sp_remind_set')) { return null; }
    suivi_plus_schema($pdo);
    if ($due === '' || $due < date_ici('Y-m-d')) { sp_remind_clear($pdo, ['key' => $key]); return null; }
    return sp_remind_set($pdo, ['key' => $key, 'due' => $due, 'title' => $title, 'notes' => $notes]);
}
function sp2_reminders(PDO $pdo, string $prefix): array
{
    if (!function_exists('sp_reminders') || !sp2_has($pdo, 'suivi_plus_reminders') || !sp2_has($pdo, 'standalone_reminders')) { return []; }
    return sp_reminders($pdo, $prefix);
}
function sp2_add_days(string $iso, int $n): string
{
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $iso)) { return ''; }
    return (new DateTimeImmutable($iso . ' 12:00:00', new DateTimeZone('UTC')))->modify(($n >= 0 ? '+' : '') . $n . ' days')->format('Y-m-d');
}

/* ───────────── sorties (ce que la page reçoit) ───────────── */
function sp2_care_out(array $r): array
{
    return ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'kind' => (string) $r['kind'], 'iso' => (string) $r['d_iso'], 'data' => json_decode((string) $r['data_json'], true) ?: (object) [], 'note' => (string) $r['note']];
}
function sp2_hatch_out(array $r): array
{
    return ['id' => (int) $r['id'], 'species' => (string) $r['species'], 'start' => (string) $r['start_iso'], 'days' => (int) $r['days'], 'due' => sp2_add_days((string) $r['start_iso'], (int) $r['days']),
        'eggs' => $r['eggs'] !== null ? (int) $r['eggs'] : null, 'hatched' => $r['hatched'] !== null ? (int) $r['hatched'] : null, 'mother_id' => $r['mother_id'] ? (int) $r['mother_id'] : null,
        'data' => json_decode((string) $r['data_json'], true) ?: (object) [], 'note' => (string) $r['note']];
}
/** 🔒 jamais private_text ici : seulement « il y a un adoptant noté » */
function sp2_foster_out(array $r): array
{
    return ['id' => (int) $r['id'], 'pet_id' => $r['pet_id'] ? (int) $r['pet_id'] : null, 'name' => (string) $r['name'], 'species' => (string) $r['species'], 'arrival' => (string) $r['arrival_iso'],
        'departure' => (string) $r['departure_iso'], 'assoc' => (string) $r['assoc'], 'care' => (string) $r['care'], 'outcome' => (string) $r['outcome'], 'has_private' => trim((string) ($r['private_text'] ?? '')) !== ''];
}
function sp2_beast_out(array $r): array
{
    return ['id' => (int) $r['id'], 'person_id' => (int) $r['person_id'], 'act_id' => $r['act_id'] ? (int) $r['act_id'] : null, 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'date' => (string) $r['d_text'],
        'species' => (string) $r['species'], 'count' => $r['count'] !== null ? (int) $r['count'] : null, 'value' => (string) $r['value'], 'note' => (string) $r['note']];
}

/* ───────────── lecture (GET : n'écrit jamais) ───────────── */
function sp2_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if ($action === 'suivi_plus2' && !$isWrite) { json_response(sp2_get($pdo, $_GET)); }
        // 🌡 la météo : une connexion, donc hors de toute transaction (lib/met_previsions.php)
        if ($action === 'suivi_plus2_write' && $isWrite && ($payload['op'] ?? '') === 'meteo_refresh') {
            require_once __DIR__ . '/met_previsions.php';
            json_response(['ok' => true, 'result' => met_refresh($pdo, safe_int($payload['place_id'] ?? 0), sp2_ro())]);
        }
        if ($action === 'suivi_plus2_write' && $isWrite) {
            $pdo->beginTransaction();
            try { $r = sp2_write($pdo, $payload); $pdo->commit(); }
            catch (Throwable $e) { if ($pdo->inTransaction()) { $pdo->rollBack(); } throw $e; }
            json_response(['ok' => true, 'result' => $r]);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}

function sp2_get(PDO $pdo, array $get): array
{
    $op = (string) ($get['op'] ?? '');
    if ($op === 'meteo') { require_once __DIR__ . '/met_previsions.php'; return met_get($pdo, safe_int($get['place_id'] ?? 0), sp2_ro()); }
    return match ($op) {
        'animal' => sp2_animal($pdo, safe_int($get['id'] ?? 0)),
        'overview' => sp2_overview($pdo),
        'hatch' => ['items' => sp2_has($pdo, 'sp2_hatch') ? array_map('sp2_hatch_out', $pdo->query('SELECT * FROM sp2_hatch WHERE deleted=0 ORDER BY start_iso DESC, id DESC LIMIT 500')->fetchAll(PDO::FETCH_ASSOC)) : [],
            'reminders' => (object) sp2_reminders($pdo, 'hatch:')],
        'tasks' => ['items' => sp2_has($pdo, 'sp2_tasks') ? array_map(static fn($r) => ['id' => (int) $r['id'], 'title' => (string) $r['title'], 'month' => (int) $r['month'], 'day' => (int) $r['day'], 'species' => (string) $r['species'], 'note' => (string) $r['note']],
            $pdo->query('SELECT * FROM sp2_tasks WHERE deleted=0 ORDER BY month, day, id')->fetchAll(PDO::FETCH_ASSOC)) : [], 'reminders' => (object) sp2_reminders($pdo, 'task:')],
        'plans' => sp2_plans($pdo),
        'fosters' => sp2_fosters($pdo),
        'foster_private' => sp2_foster_private($pdo, safe_int($get['id'] ?? 0)),
        'foster_csv' => sp2_foster_csv($pdo),
        'lots' => sp2_lots($pdo),
        'family_time' => sp2_family_time($pdo),
        'beasts' => sp2_beasts($pdo, safe_int($get['person_id'] ?? 0)),
        'sheet' => sp2_sheet($pdo, safe_int($get['id'] ?? 0)),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

/** une fiche d'animal : ses visites de sabots, toilettages, tontes, notes d'état, contrôles d'identification ; voyage, urgence, « dehors » */
function sp2_animal(PDO $pdo, int $id): array
{
    if ($id <= 0) { throw new RuntimeException('Animal introuvable.'); }
    $care = []; $docs = [];
    if (sp2_has($pdo, 'sp2_care')) { $s = $pdo->prepare('SELECT * FROM sp2_care WHERE pet_id=? AND deleted=0 ORDER BY d_iso DESC, id DESC LIMIT 2000'); $s->execute([$id]); $care = array_map('sp2_care_out', $s->fetchAll(PDO::FETCH_ASSOC)); }
    if (sp2_has($pdo, 'sp2_docs')) { $s = $pdo->prepare('SELECT kind, data_json FROM sp2_docs WHERE pet_id=?'); $s->execute([$id]); foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) { $docs[(string) $r['kind']] = json_decode((string) $r['data_json'], true) ?: (object) []; } }
    $rem = [];
    foreach (['hoof', 'groom', 'shear', 'ident', 'travel'] as $k) { $rem += sp2_reminders($pdo, $k . ':' . $id); }
    return ['id' => $id, 'care' => $care, 'docs' => (object) $docs, 'reminders' => (object) $rem];
}

/** pour les widgets et l'alerte : la dernière visite par animal et par sorte, les couvées en cours, les animaux « dehors » */
function sp2_overview(PDO $pdo): array
{
    $last = []; $outdoor = []; $hatch = []; $limits = [];
    if (sp2_has($pdo, 'sp2_care')) {
        foreach ($pdo->query("SELECT c.* FROM sp2_care c JOIN (SELECT pet_id, kind, max(d_iso) AS m FROM sp2_care WHERE deleted=0 AND kind IN ('hoof','groom','shear','idcheck') GROUP BY pet_id, kind) x ON x.pet_id=c.pet_id AND x.kind=c.kind AND x.m=c.d_iso WHERE c.deleted=0 ORDER BY c.id") as $r) {
            $last[] = sp2_care_out($r);
        }
    }
    if (sp2_has($pdo, 'sp2_docs')) { foreach ($pdo->query("SELECT pet_id, data_json FROM sp2_docs WHERE kind='outdoor'") as $r) { $d = json_decode((string) $r['data_json'], true) ?: []; if (!empty($d['on'])) { $outdoor[] = (int) $r['pet_id']; $limits[(int) $r['pet_id']] = array_filter(['heat' => $d['heat'] ?? null, 'frost' => $d['frost'] ?? null], 'is_numeric'); } } }
    if (sp2_has($pdo, 'sp2_hatch')) { $hatch = array_map('sp2_hatch_out', $pdo->query("SELECT * FROM sp2_hatch WHERE deleted=0 AND hatched IS NULL ORDER BY start_iso DESC LIMIT 50")->fetchAll(PDO::FETCH_ASSOC)); }
    $ids = array_merge(array_column($last, 'pet_id'), $outdoor);
    return ['last' => $last, 'outdoor' => $outdoor, 'limits' => (object) $limits, 'hatch' => $hatch, 'pets' => (object) sp2_titles($pdo, $ids)];
}

function sp2_plans(PDO $pdo): array
{
    if (!sp2_has($pdo, 'sp2_plans')) { return ['plans' => [], 'moves' => [], 'pets' => (object) []]; }
    $plans = array_map(static fn($r) => ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'data' => json_decode((string) $r['data_json'], true) ?: ['cells' => []]], $pdo->query('SELECT * FROM sp2_plans WHERE deleted=0 ORDER BY id')->fetchAll(PDO::FETCH_ASSOC));
    $moves = sp2_has($pdo, 'sp2_place_moves') ? array_map(static fn($m) => ['id' => (int) $m['id'], 'plan_id' => (int) $m['plan_id'], 'cell' => (string) $m['cell'], 'pet_id' => (int) $m['pet_id'], 'start' => (string) $m['start_iso'], 'end' => (string) $m['end_iso']],
        $pdo->query('SELECT * FROM sp2_place_moves ORDER BY start_iso, id')->fetchAll(PDO::FETCH_ASSOC)) : [];
    return ['plans' => $plans, 'moves' => $moves, 'pets' => (object) sp2_titles($pdo, array_column($moves, 'pet_id'))];
}

function sp2_fosters(PDO $pdo): array
{
    if (!sp2_has($pdo, 'sp2_fosters')) { return ['items' => [], 'pets' => (object) []]; }
    $rows = $pdo->query('SELECT * FROM sp2_fosters WHERE deleted=0 ORDER BY arrival_iso DESC, id DESC LIMIT 5000')->fetchAll(PDO::FETCH_ASSOC);
    return ['items' => array_map('sp2_foster_out', $rows), 'pets' => (object) sp2_titles($pdo, array_column($rows, 'pet_id'))];
}
/** 🔒 le nom de l'adoptant, à la demande seulement ; jamais en consultation ni pour un invité */
function sp2_foster_private(PDO $pdo, int $id): array
{
    if (sp2_ro()) { throw new RuntimeException('Mode consultation : le nom de l’adoptant reste caché.'); }
    if (!sp2_has($pdo, 'sp2_fosters')) { return ['id' => $id, 'text' => '']; }
    $s = $pdo->prepare('SELECT private_text FROM sp2_fosters WHERE id=? AND deleted=0'); $s->execute([$id]);
    return ['id' => $id, 'text' => (string) ($s->fetchColumn() ?: '')];
}
/** ⤓ CSV des accueils (sans l'adoptant) : « ; », pour un tableur français */
function sp2_foster_csv(PDO $pdo): array
{
    if (sp2_ro()) { throw new RuntimeException('Mode consultation : pas d’export.'); }
    $cell = static function (string $v): string { $v = preg_match('/^[=+\-@\t\r]/', $v) ? "'" . $v : $v; return '"' . str_replace('"', '""', $v) . '"'; };
    $lines = [implode(';', array_map($cell, ['Animal', 'Espèce', 'Arrivée', 'Départ', 'Association', 'Soins', 'Suite']))];
    $data = sp2_fosters($pdo);
    $pets = (array) $data['pets'];
    foreach ($data['items'] as $f) {
        $name = $f['pet_id'] && isset($pets[$f['pet_id']]) ? (string) $pets[$f['pet_id']]['title'] : $f['name'];
        $lines[] = implode(';', array_map($cell, [$name, $f['species'], $f['arrival'], $f['departure'], $f['assoc'], $f['care'], $f['outcome']]));
    }
    return ['filename' => 'familles-d-accueil.csv', 'csv' => "\u{FEFF}" . implode("\r\n", $lines) . "\r\n"];
}

/** 🐄 les lots : les groupes de sorte « lot » (animal_groups) et leurs membres actuels */
function sp2_lots(PDO $pdo): array
{
    if (!sp2_has($pdo, 'animal_groups') || !sp2_has($pdo, 'animal_memberships')) { return ['lots' => [], 'pets' => (object) []]; }
    $lots = []; $all = [];
    foreach ($pdo->query("SELECT * FROM animal_groups WHERE kind='lot' ORDER BY name COLLATE NOCASE") as $g) {
        $s = $pdo->prepare("SELECT pet_id FROM animal_memberships WHERE group_id=? AND end_date='' AND end_iso='' ORDER BY id"); $s->execute([(int) $g['id']]);
        $m = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $all = array_merge($all, $m);
        $lots[] = ['id' => (int) $g['id'], 'name' => (string) $g['name'], 'species' => (string) $g['species'], 'note' => (string) $g['note'], 'members' => $m];
    }
    $weights = [];
    if ($all && sp2_has($pdo, 'animal_health')) {
        $in = implode(',', array_unique($all));
        foreach ($pdo->query("SELECT pet_id, weight_g, ev_iso FROM animal_health WHERE weight_g IS NOT NULL AND pet_id IN ($in) ORDER BY ev_iso, id") as $w) { $weights[(int) $w['pet_id']] = ['g' => (float) $w['weight_g'], 'iso' => (string) $w['ev_iso']]; }
    }
    return ['lots' => $lots, 'pets' => (object) sp2_titles($pdo, $all), 'last_weight' => (object) $weights];
}

/** 🕰 les animaux liés à des personnes, avec leurs maîtres : vivants masqués en consultation et pour les invités ; fiches confidentielles jamais */
function sp2_family_time(PDO $pdo): array
{
    if (!sp2_has($pdo, 'pet_people') || !sp2_has($pdo, 'pets')) { return ['owners' => [], 'pets' => []]; }
    require_once __DIR__ . '/dates_feter.php';
    $hidden = function_exists('df_hidden_people') ? df_hidden_people($pdo) : [];
    $maskLiving = sp2_ro();
    $links = $pdo->query('SELECT pet_id, person_id, role FROM pet_people ORDER BY pet_id')->fetchAll(PDO::FETCH_ASSOC);
    $pids = array_values(array_unique(array_map(static fn($l) => (int) $l['person_id'], $links)));
    $people = []; $nMasked = 0;
    if ($pids) {
        $in = implode(',', $pids);
        $q = $pdo->query("SELECT p.id, p.first_name, p.last_name, p.living_status,
                MIN(CASE WHEN t.gedcom_tag IN ('BIRT','CHR','BAPM') THEN e.year END) AS b, MIN(CASE WHEN t.gedcom_tag IN ('DEAT','BURI','CREM') THEN e.year END) AS d
            FROM persons p LEFT JOIN events e ON e.person_id=p.id LEFT JOIN event_types t ON t.id=e.event_type_id WHERE p.id IN ($in) GROUP BY p.id");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $id = (int) $p['id']; $h = $hidden[$id] ?? '';
            if ($h === 'private') { continue; } // 🔒 jamais
            $masked = $maskLiving && ($h === 'living' || ($p['living_status'] ?? '') === 'living');
            $people[$id] = $masked ? ['id' => 0, 'key' => 'v' . (++$nMasked), 'name' => 'Personne vivante', 'b' => null, 'd' => null, 'masked' => true]
                : ['id' => $id, 'key' => 'p' . $id, 'name' => trim((string) $p['first_name'] . ' ' . (string) $p['last_name']) ?: 'Sans nom', 'b' => $p['b'] !== null ? (int) $p['b'] : null, 'd' => $p['d'] !== null ? (int) $p['d'] : null, 'masked' => false];
        }
    }
    $petIds = array_values(array_unique(array_map(static fn($l) => (int) $l['pet_id'], $links)));
    $pets = [];
    foreach ($petIds as $pid) {
        $r = function_exists('pet_row') ? pet_row($pdo, $pid) : null; if (!$r) { continue; }
        $d = $r['d']; $yr = static fn($t) => preg_match('/(1[0-9]{3}|20[0-9]{2})/', (string) $t, $m) ? (int) $m[1] : null;
        $own = array_values(array_unique(array_filter(array_map(static fn($l) => (int) $l['pet_id'] === $pid && isset($people[(int) $l['person_id']]) ? $people[(int) $l['person_id']]['key'] : null, $links))));
        if (!$own) { continue; }
        $pets[] = ['id' => $pid, 'title' => pet_title($d), 'species' => (string) ($d['species'] ?? ''), 'b' => $yr($d['birth_date'] ?? ''), 'd' => $yr($d['death_date'] ?? ''), 'owners' => $own];
    }
    $owners = []; foreach ($people as $p) { $owners[$p['key']] = $p; }
    return ['owners' => array_values($owners), 'pets' => $pets, 'masked' => $maskLiving];
}

/** 📜 les bêtes relevées pour une personne (et le nom des actes liés) */
function sp2_beasts(PDO $pdo, int $personId): array
{
    if ($personId <= 0 || !sp2_has($pdo, 'sp2_beasts')) { return ['items' => [], 'acts' => (object) []]; }
    $s = $pdo->prepare('SELECT * FROM sp2_beasts WHERE person_id=? AND deleted=0 ORDER BY year, id'); $s->execute([$personId]);
    $rows = array_map('sp2_beast_out', $s->fetchAll(PDO::FETCH_ASSOC));
    $acts = [];
    $ids = array_values(array_unique(array_filter(array_column($rows, 'act_id'))));
    if ($ids && sp2_has($pdo, 'act_transcriptions')) { foreach ($pdo->query('SELECT id, title, date_text FROM act_transcriptions WHERE id IN (' . implode(',', array_map('intval', $ids)) . ')') as $a) { $acts[(int) $a['id']] = trim((string) $a['title'] . ' ' . (string) $a['date_text']); } }
    return ['items' => $rows, 'acts' => (object) $acts];
}

/** 📖 🚑 de quoi faire le livret et la fiche urgence : la fiche, les maîtres (vivants ou non), la santé, les soins */
function sp2_sheet(PDO $pdo, int $id): array
{
    $d = pet_detail($pdo, $id);
    $owners = [];
    $ownerIds = array_values(array_unique(array_filter(array_map(static fn($o) => (int) ($o['person_id'] ?? 0), $d['data']['owners'] ?? []))));
    $living = [];
    if ($ownerIds) {
        require_once __DIR__ . '/dates_feter.php';
        $hidden = df_hidden_people($pdo); // id => 'living' | 'private' (les mêmes règles que partout ailleurs)
        foreach ($pdo->query('SELECT id FROM persons WHERE id IN (' . implode(',', $ownerIds) . ')') as $p) { $h = $hidden[(int) $p['id']] ?? ''; $living[(int) $p['id']] = ['living' => $h !== '', 'private' => $h === 'private']; }
    }
    foreach ($d['data']['owners'] ?? [] as $o) {
        $pid = (int) ($o['person_id'] ?? 0); $l = $living[$pid] ?? null;
        if ($l && $l['private']) { continue; }
        $owners[] = ['name' => (string) ($o['name'] ?? ''), 'role' => (string) ($o['role'] ?? ''), 'from' => (string) ($o['from'] ?? ''), 'to' => (string) ($o['to'] ?? ''), 'living' => $l ? $l['living'] : true]; // sans fiche : on ne sait pas, donc « peut-être vivant »
    }
    $health = [];
    if (sp2_has($pdo, 'animal_health')) { $s = $pdo->prepare('SELECT ev_date, ev_iso, what_text, care, meds, weight_g FROM animal_health WHERE pet_id=? ORDER BY ev_iso DESC, id DESC LIMIT 30'); $s->execute([$id]); $health = $s->fetchAll(PDO::FETCH_ASSOC); }
    $data = $d['data']; unset($data['owners']);
    return ['id' => $id, 'title' => $d['title'], 'data' => $data, 'owners' => $owners, 'media' => array_slice($d['media'] ?? [], 0, 6), 'ancestors' => $d['ancestors'] ?? [],
        'health' => $health, 'care' => sp2_animal($pdo, $id)['care']];
}

/* ───────────── écriture (POST) ───────────── */
function sp2_write(PDO $pdo, array $d): array
{
    sp2_schema($pdo);
    $op = (string) ($d['op'] ?? '');
    return match ($op) {
        'care_save' => sp2_care_save($pdo, $d),
        'doc_save' => sp2_doc_save($pdo, $d),
        'remind' => sp2_remind_op($pdo, $d),
        'hatch_save' => sp2_hatch_save($pdo, $d),
        'task_save' => sp2_task_save($pdo, $d),
        'task_remind_all' => sp2_task_remind_all($pdo, $d),
        'plan_save' => sp2_plan_save($pdo, $d),
        'place_move' => sp2_place_move($pdo, $d),
        'place_undo' => sp2_place_undo($pdo, $d),
        'foster_save' => sp2_foster_save($pdo, $d),
        'lot_save' => sp2_lot_save($pdo, $d),
        'lot_action' => sp2_lot_action($pdo, $d),
        'trap_import' => sp2_trap_import($pdo, $d),
        'batch_undo' => sp2_batch_undo($pdo, $d),
        'beast_save' => sp2_beast_save($pdo, $d),
        'delete' => sp2_delete($pdo, $d, true),
        'restore' => sp2_delete($pdo, $d, false),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

/** 🐴 ✂️ ⚖️ 🔔 une visite (sabots, toilettage, tonte, note d'état, contrôle de l'identification) ; « next » → un rappel */
function sp2_care_save(PDO $pdo, array $d): array
{
    $pet = sp2_pet_ok($pdo, $d['pet_id'] ?? 0);
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, SP2_CARE_KINDS, true)) { throw new RuntimeException('Sorte de soin inconnue.'); }
    $iso = sp2_iso($d['date'] ?? '', true);
    $data = is_array($d['data'] ?? null) ? $d['data'] : [];
    if ($kind === 'bcs') {
        $scale = (int) ($data['scale'] ?? 9) === 5 ? 5 : 9; $score = sp2_num($data['score'] ?? null, 1, $scale);
        if ($score === null) { throw new RuntimeException('Donne une note entre 1 et ' . $scale . '.'); }
        $data = ['scale' => $scale, 'score' => round($score * 2) / 2];
    }
    if ($kind === 'shear') { $data['wool_kg'] = sp2_num($data['wool_kg'] ?? null, 0, 1000); }
    $id = safe_int($d['id'] ?? 0); $note = sp2_txt($d['note'] ?? '', 100000);
    if ($id) {
        $s = $pdo->prepare('UPDATE sp2_care SET d_iso=?, data_json=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND pet_id=? AND deleted=0'); $s->execute([$iso, sp2_json($data), $note, $id, $pet]);
        if (!$s->rowCount()) { throw new RuntimeException('Visite introuvable.'); }
    } else {
        $pdo->prepare('INSERT INTO sp2_care(pet_id, kind, d_iso, data_json, note) VALUES(?,?,?,?,?)')->execute([$pet, $kind, $iso, sp2_json($data), $note]);
        $id = (int) $pdo->lastInsertId();
    }
    log_change($pdo, 'sp2_care', $id, 'update', 'Suivi des animaux : ' . $kind . ' le ' . $iso);
    $rem = null;
    $next = sp2_iso($d['next'] ?? '');
    $rkey = ['hoof' => 'hoof', 'groom' => 'groom', 'shear' => 'shear', 'idcheck' => 'ident'][$kind] ?? '';
    if ($rkey !== '' && array_key_exists('next', $d)) { $rem = sp2_remind($pdo, $rkey . ':' . $pet, $next, sp2_txt($d['remind_title'] ?? 'Rappel', 300), sp2_txt($d['remind_notes'] ?? '', 1000)); }
    return ['id' => $id, 'reminder' => $rem];
}

/** 🧳 🚑 🌡 une page d'un animal (liste du voyage, fiche urgence, « vit dehors ») */
function sp2_doc_save(PDO $pdo, array $d): array
{
    $pet = sp2_pet_ok($pdo, $d['pet_id'] ?? 0);
    $kind = (string) ($d['kind'] ?? ''); if (!in_array($kind, SP2_DOC_KINDS, true)) { throw new RuntimeException('Page inconnue.'); }
    $s = $pdo->prepare('SELECT data_json FROM sp2_docs WHERE pet_id=? AND kind=?'); $s->execute([$pet, $kind]); $before = $s->fetchColumn(); $s->closeCursor();
    $pdo->prepare('INSERT INTO sp2_docs(pet_id, kind, data_json) VALUES(?,?,?) ON CONFLICT(pet_id, kind) DO UPDATE SET data_json=excluded.data_json, updated_at=CURRENT_TIMESTAMP')->execute([$pet, $kind, sp2_json($d['data'] ?? [])]);
    return ['pet_id' => $pet, 'kind' => $kind, 'before' => $before !== false ? (json_decode((string) $before, true) ?: (object) []) : null];
}

/** ⏰ un rappel daté pour un animal (voyage : rage, rendez-vous ; identification) */
function sp2_remind_op(PDO $pdo, array $d): array
{
    $key = sp2_txt($d['key'] ?? '', 80);
    if (!preg_match('/^(travel|ident|hoof|groom|shear):[0-9]{1,10}(:[a-z0-9_-]{1,30})?$/', $key)) { throw new RuntimeException('Rappel inconnu.'); }
    return ['key' => $key, 'reminder' => sp2_remind($pdo, $key, sp2_iso($d['due'] ?? ''), sp2_txt($d['title'] ?? 'Rappel', 300), sp2_txt($d['notes'] ?? '', 100000))];
}

/** 🥚 une mise en couveuse : la date, l'espèce (durée indicative), les œufs, le mirage, les éclos ; rappels mirage et éclosion */
function sp2_hatch_save(PDO $pdo, array $d): array
{
    $sp = array_key_exists((string) ($d['species'] ?? ''), SP2_HATCH_SPECIES) ? (string) $d['species'] : 'autre';
    $start = sp2_iso($d['start'] ?? '', true, 'Donne le jour de la mise en couveuse.');
    $days = sp2_int($d['days'] ?? null, 10, 60) ?? SP2_HATCH_SPECIES[$sp];
    $vals = [$sp, $start, $days, sp2_int($d['eggs'] ?? null, 0, 10000), sp2_int($d['hatched'] ?? null, 0, 10000), sp2_pet_ok($pdo, $d['mother_id'] ?? 0, false), sp2_json($d['data'] ?? []), sp2_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) {
        $s = $pdo->prepare('UPDATE sp2_hatch SET species=?, start_iso=?, days=?, eggs=?, hatched=?, mother_id=?, data_json=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Couvée introuvable.'); }
    } else { $pdo->prepare('INSERT INTO sp2_hatch(species, start_iso, days, eggs, hatched, mother_id, data_json, note) VALUES(?,?,?,?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'sp2_hatch', $id, 'update', 'Couveuse : mise le ' . $start);
    $title = sp2_txt($d['title'] ?? 'Couveuse', 200);
    $done = $vals[4] !== null;
    $r1 = sp2_remind($pdo, 'hatch:' . $id . ':candle', $done ? '' : sp2_add_days($start, 7), '🥚 ' . $title . ' : mirage', '');
    $r2 = sp2_remind($pdo, 'hatch:' . $id . ':due', $done ? '' : sp2_add_days($start, $days), '🐣 ' . $title . ' : éclosion prévue (indicatif)', '');
    return ['id' => $id, 'due' => sp2_add_days($start, $days), 'reminders' => [$r1, $r2]];
}

/** 🗓 une tâche qui revient chaque année (mois, jour) ; un rappel pour la prochaine fois */
function sp2_task_save(PDO $pdo, array $d): array
{
    $title = sp2_txt($d['title'] ?? '', 200); if ($title === '') { throw new RuntimeException('Dis ce qu’il faut faire.'); }
    $m = sp2_int($d['month'] ?? null, 1, 12) ?? 1; $day = sp2_int($d['day'] ?? null, 1, 31) ?? 1;
    $vals = [$title, $m, $day, sp2_txt($d['species'] ?? '', 40), sp2_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp2_tasks SET title=?, month=?, day=?, species=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]); if (!$s->rowCount()) { throw new RuntimeException('Tâche introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp2_tasks(title, month, day, species, note) VALUES(?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    $rem = !empty($d['remind']) ? sp2_remind($pdo, 'task:' . $id, sp2_next_occurrence($m, $day, date_ici('Y-m-d')), '🗓 ' . $title, sp2_txt($d['note'] ?? '', 100000)) : null;
    if (empty($d['remind']) && function_exists('sp_remind_clear')) { suivi_plus_schema($pdo); sp_remind_clear($pdo, ['key' => 'task:' . $id]); }
    return ['id' => $id, 'reminder' => $rem];
}
function sp2_next_occurrence(int $m, int $day, string $today): string
{
    $y = (int) substr($today, 0, 4);
    for ($i = 0; $i < 3; $i++) { $dd = min($day, cal_days_in_month_safe($m, $y + $i)); $iso = sprintf('%04d-%02d-%02d', $y + $i, $m, $dd); if ($iso >= $today) { return $iso; } }
    return '';
}
function cal_days_in_month_safe(int $m, int $y): int { return (int) (new DateTimeImmutable(sprintf('%04d-%02d-01', $y, $m)))->format('t'); }
/** 🗓 « ⏰ Programmer les rappels » : la prochaine date de chaque tâche cochée */
function sp2_task_remind_all(PDO $pdo, array $d): array
{
    $ids = array_slice(array_values(array_filter(array_map('intval', (array) ($d['ids'] ?? [])))), 0, 500); $n = 0;
    foreach ($ids as $id) {
        $s = $pdo->prepare('SELECT * FROM sp2_tasks WHERE id=? AND deleted=0'); $s->execute([$id]); $t = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if (!$t) { continue; }
        if (sp2_remind($pdo, 'task:' . $id, sp2_next_occurrence((int) $t['month'], (int) $t['day'], date_ici('Y-m-d')), '🗓 ' . $t['title'], (string) $t['note'])) { $n++; }
    }
    return ['n' => $n];
}

/** 🏠 un plan : des cases nommées (rectangles) ; une case peut montrer une parcelle des pâtures */
function sp2_plan_save(PDO $pdo, array $d): array
{
    $name = sp2_txt($d['name'] ?? '', 120) ?: 'Plan';
    $cells = [];
    foreach (array_slice(is_array($d['cells'] ?? null) ? $d['cells'] : [], 0, 200) as $c) {
        if (!is_array($c)) { continue; }
        $id = preg_match('/^[a-z0-9_-]{1,24}$/i', (string) ($c['id'] ?? '')) ? (string) $c['id'] : 'c' . bin2hex(random_bytes(4));
        $cells[] = ['id' => $id, 'name' => sp2_txt($c['name'] ?? '', 60) ?: 'Case', 'kind' => sp2_txt($c['kind'] ?? '', 20), 'x' => sp2_int($c['x'] ?? 0, 0, 2000) ?? 0, 'y' => sp2_int($c['y'] ?? 0, 0, 2000) ?? 0,
            'w' => sp2_int($c['w'] ?? 80, 20, 2000) ?? 80, 'h' => sp2_int($c['h'] ?? 60, 20, 2000) ?? 60, 'site_id' => safe_int($c['site_id'] ?? 0) ?: null];
    }
    $data = sp2_json(['cells' => $cells, 'w' => sp2_int($d['w'] ?? 600, 200, 2000) ?? 600, 'h' => sp2_int($d['h'] ?? 400, 150, 2000) ?? 400]);
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp2_plans SET name=?, data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([$name, $data, $id]); if (!$s->rowCount()) { throw new RuntimeException('Plan introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp2_plans(name, data_json) VALUES(?,?)')->execute([$name, $data]); $id = (int) $pdo->lastInsertId(); }
    return ['id' => $id];
}
/** 🏠 un animal glissé dans une case : le séjour d'avant (dans ce plan) se ferme le même jour */
function sp2_place_move(PDO $pdo, array $d): array
{
    $plan = safe_int($d['plan_id'] ?? 0); if (!sp2_row($pdo, 'sp2_plans', $plan)) { throw new RuntimeException('Plan introuvable.'); }
    $pets = array_values(array_unique(array_filter(array_map('intval', is_array($d['pet_ids'] ?? null) ? $d['pet_ids'] : [$d['pet_id'] ?? 0]))));
    $cell = preg_match('/^[a-z0-9_-]{1,24}$/i', (string) ($d['cell'] ?? '')) ? (string) $d['cell'] : throw new RuntimeException('Case inconnue.');
    $iso = sp2_iso($d['date'] ?? '') ?: date_ici('Y-m-d');
    $undo = ['created' => [], 'closed' => []];
    foreach ($pets as $pet) {
        sp2_pet_ok($pdo, $pet);
        $s = $pdo->prepare("SELECT id, cell FROM sp2_place_moves WHERE plan_id=? AND pet_id=? AND end_iso='' ORDER BY id DESC"); $s->execute([$plan, $pet]); $open = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($open && $open[0]['cell'] === $cell) { continue; }
        foreach ($open as $o) { $pdo->prepare('UPDATE sp2_place_moves SET end_iso=? WHERE id=?')->execute([$iso, (int) $o['id']]); $undo['closed'][] = (int) $o['id']; }
        $pdo->prepare('INSERT INTO sp2_place_moves(plan_id, cell, pet_id, start_iso) VALUES(?,?,?,?)')->execute([$plan, $cell, $pet, $iso]); $undo['created'][] = (int) $pdo->lastInsertId();
    }
    return ['batch' => sp2_batch($pdo, 'place', count($undo['created']) . ' déplacement(s)', $undo), 'n' => count($undo['created'])];
}
function sp2_place_undo(PDO $pdo, array $d): array { return sp2_batch_undo($pdo, $d); }

/** 🤝 un animal accueilli ; 🔒 l'adoptant dans private_text (jamais relu par les listes) */
function sp2_foster_save(PDO $pdo, array $d): array
{
    $pet = sp2_pet_ok($pdo, $d['pet_id'] ?? 0, false);
    $name = sp2_txt($d['name'] ?? '', 120);
    if (!$pet && $name === '') { throw new RuntimeException('Choisis l’animal ou écris son nom.'); }
    $outcome = in_array($d['outcome'] ?? '', SP2_FOSTER_OUTCOMES, true) ? (string) $d['outcome'] : '';
    $vals = [$pet, $name, sp2_txt($d['species'] ?? '', 40), sp2_iso($d['arrival'] ?? '', true, 'Donne le jour d’arrivée.'), sp2_iso($d['departure'] ?? ''), sp2_txt($d['assoc'] ?? '', 200), sp2_txt($d['care'] ?? '', 4000), $outcome];
    $id = safe_int($d['id'] ?? 0);
    $keepPrivate = !array_key_exists('private_text', $d);
    $priv = sp2_txt($d['private_text'] ?? '', 300);
    if ($id) {
        $sql = 'UPDATE sp2_fosters SET pet_id=?, name=?, species=?, arrival_iso=?, departure_iso=?, assoc=?, care=?, outcome=?' . ($keepPrivate ? '' : ', private_text=?') . ', updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0';
        $s = $pdo->prepare($sql); $s->execute($keepPrivate ? [...$vals, $id] : [...$vals, $priv, $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Accueil introuvable.'); }
    } else { $pdo->prepare('INSERT INTO sp2_fosters(pet_id, name, species, arrival_iso, departure_iso, assoc, care, outcome, private_text) VALUES(?,?,?,?,?,?,?,?,?)')->execute([...$vals, $priv]); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'sp2_foster', $id, 'update', 'Famille d’accueil : accueil n°' . $id); // 🔒 rien d'autre au journal
    return ['id' => $id];
}

/** 🐄 un lot : un groupe de sorte « lot » ; ses membres (entrées et sorties datées du jour) */
function sp2_lot_save(PDO $pdo, array $d): array
{
    suivi_schema($pdo);
    $id = safe_int($d['id'] ?? 0);
    $name = sp2_txt($d['name'] ?? '', 160); if ($name === '') { throw new RuntimeException('Donne un nom au lot.'); }
    $pets = array_values(array_unique(array_filter(array_map('intval', (array) ($d['pet_ids'] ?? [])), static fn($x) => $x > 0 && suivi_pet_exists($pdo, $x))));
    $today = date_ici('Y-m-d'); $todayFr = date_ici('d/m/Y');
    if ($id) {
        $s = $pdo->prepare("SELECT 1 FROM animal_groups WHERE id=? AND kind='lot'"); $s->execute([$id]); if (!$s->fetchColumn()) { throw new RuntimeException('Lot introuvable.'); } $s->closeCursor();
        $pdo->prepare('UPDATE animal_groups SET name=?, species=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$name, sp2_txt($d['species'] ?? '', 120), sp2_txt($d['note'] ?? '', 100000), $id]);
    } else {
        $pdo->prepare("INSERT INTO animal_groups(name, kind, species, note) VALUES(?, 'lot', ?, ?)")->execute([$name, sp2_txt($d['species'] ?? '', 120), sp2_txt($d['note'] ?? '', 100000)]);
        $id = (int) $pdo->lastInsertId();
    }
    $s = $pdo->prepare("SELECT id, pet_id FROM animal_memberships WHERE group_id=? AND end_date='' AND end_iso=''"); $s->execute([$id]); $cur = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $have = array_map(static fn($m) => (int) $m['pet_id'], $cur);
    foreach ($cur as $m) { if (!in_array((int) $m['pet_id'], $pets, true)) { $pdo->prepare("UPDATE animal_memberships SET end_date=?, end_iso=?, end_reason='transfert' WHERE id=?")->execute([$todayFr, $today, (int) $m['id']]); } }
    foreach ($pets as $p) { if (!in_array($p, $have, true)) { $pdo->prepare("INSERT INTO animal_memberships(pet_id, group_id, start_date, start_iso, start_reason) VALUES(?,?,?,?,'entree')")->execute([$p, $id, $todayFr, $today]); } }
    log_change($pdo, 'animal_group', $id, 'update', 'Lot enregistré : ' . $name);
    return ['id' => $id, 'n' => count($pets)];
}

/** 🐄 agir sur tout le lot : un soin à chacun, une pesée en série, un déplacement (pâture ou case d'un plan) ; « ↶ Annuler » */
function sp2_lot_action(PDO $pdo, array $d): array
{
    suivi_schema($pdo);
    $action = (string) ($d['action'] ?? '');
    $date = sp2_txt($d['date'] ?? '', 60) ?: date_ici('d/m/Y');
    $undo = ['health' => [], 'pasture' => [], 'closed_pasture' => [], 'created' => [], 'closed' => []];
    $pets = array_values(array_unique(array_filter(array_map('intval', (array) ($d['pet_ids'] ?? [])), static fn($x) => $x > 0)));
    if (!$pets) { throw new RuntimeException('Le lot est vide.'); }
    if ($action === 'care') {
        $what = sp2_txt($d['what'] ?? '', 300); if ($what === '') { throw new RuntimeException('Dis quel soin.'); }
        foreach ($pets as $p) { $r = suivi_save_health($pdo, ['pet_id' => $p, 'date' => $date, 'what_kind' => sp2_txt($d['what_kind'] ?? 'soin', 40), 'what_text' => $what, 'care' => sp2_txt($d['care'] ?? '', 2000), 'meds' => sp2_txt($d['meds'] ?? '', 1000), 'state' => '']); $undo['health'][] = (int) $r['id']; }
        return ['batch' => sp2_batch($pdo, 'lot_care', count($pets) . ' soin(s) : ' . $what, $undo), 'n' => count($pets)];
    }
    if ($action === 'weigh') {
        $n = 0;
        foreach ((array) ($d['weights'] ?? []) as $w) {
            $p = safe_int($w['pet_id'] ?? 0); $g = sp2_num($w['g'] ?? null, 0.1, 5e7); if (!$p || $g === null || !in_array($p, $pets, true)) { continue; }
            $r = suivi_save_health($pdo, ['pet_id' => $p, 'date' => $date, 'what_kind' => 'pesee', 'what_text' => 'Pesée', 'weight_g' => $g, 'state' => '']); $undo['health'][] = (int) $r['id']; $n++;
        }
        if (!$n) { throw new RuntimeException('Aucun poids écrit.'); }
        return ['batch' => sp2_batch($pdo, 'lot_weigh', $n . ' pesée(s)', $undo), 'n' => $n];
    }
    if ($action === 'move') {
        if (safe_int($d['plan_id'] ?? 0)) { $r = sp2_place_move($pdo, ['plan_id' => $d['plan_id'], 'cell' => $d['cell'] ?? '', 'pet_ids' => $pets, 'date' => sp2_iso($date) ?: date_ici('Y-m-d')]); return $r; }
        $site = safe_int($d['site_id'] ?? 0); if (!$site || !function_exists('sp_move_save')) { throw new RuntimeException('Choisis une case du plan ou une parcelle.'); }
        suivi_plus_schema($pdo);
        foreach ($pets as $p) {
            $s = $pdo->prepare("SELECT id FROM pasture_moves WHERE pet_id=? AND end_iso='' AND end_date=''"); $s->execute([$p]); $open = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN)); $s->closeCursor();
            foreach ($open as $o) { $pdo->prepare('UPDATE pasture_moves SET end_date=?, end_iso=? WHERE id=?')->execute([$date, sp2_iso($date) ?: date_ici('Y-m-d'), $o]); $undo['closed_pasture'][] = $o; }
            $pdo->prepare('INSERT INTO pasture_moves(site_id, pet_id, start_date, start_iso) VALUES(?,?,?,?)')->execute([$site, $p, $date, sp2_iso($date) ?: date_ici('Y-m-d')]); $undo['pasture'][] = (int) $pdo->lastInsertId();
        }
        return ['batch' => sp2_batch($pdo, 'lot_move', count($pets) . ' déplacement(s)', $undo), 'n' => count($pets)];
    }
    throw new RuntimeException('Action inconnue.');
}

/** 📷 des passages de piège photo → des observations (source « piège », n° du piège), en une fois ; « ↶ Annuler » les retire */
function sp2_trap_import(PDO $pdo, array $d): array
{
    suivi_schema($pdo);
    $items = array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 2000);
    if (!$items) { throw new RuntimeException('Aucun passage à créer.'); }
    $undo = ['obs' => []];
    foreach ($items as $it) {
        if (!is_array($it)) { continue; }
        $sea = ['camera' => sp2_txt($it['camera'] ?? '', 120)];
        $r = suivi_save_obs($pdo, ['pet_id' => safe_int($it['pet_id'] ?? 0), 'date' => sp2_txt($it['date'] ?? '', 60), 'time' => sp2_txt($it['time'] ?? '', 10), 'place_id' => safe_int($it['place_id'] ?? 0), 'site_id' => safe_int($it['site_id'] ?? 0),
            'lat' => $it['lat'] ?? null, 'lon' => $it['lon'] ?? null, 'count' => $it['count'] ?? null, 'media_ids' => $it['media_ids'] ?? [], 'note' => sp2_txt($it['note'] ?? '', 100000), 'source' => 'piege', 'sea' => $sea,
            'behaviors' => is_array($it['behaviors'] ?? null) ? $it['behaviors'] : [], 'place_text' => sp2_txt($it['place_text'] ?? '', 200)]);
        $undo['obs'][] = (int) $r['id'];
    }
    return ['batch' => sp2_batch($pdo, 'trap', count($undo['obs']) . ' observation(s) de piège photo', $undo), 'ids' => $undo['obs']];
}

function sp2_batch(PDO $pdo, string $kind, string $summary, array $undo): int
{
    $pdo->prepare('INSERT INTO sp2_batches(kind, summary, undo_json) VALUES(?,?,?)')->execute([$kind, mb_substr(i18n_fr_s($summary), 0, 300), json_encode($undo)]);
    return (int) $pdo->lastInsertId();
}
/** ↶ une série entière : les lignes créées partent, les séjours fermés se rouvrent */
function sp2_batch_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['batch'] ?? 0);
    $s = $pdo->prepare('SELECT * FROM sp2_batches WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new RuntimeException('Rien à annuler.'); }
    if ((int) $b['undone']) { return ['batch' => $id, 'already' => true]; }
    $u = json_decode((string) $b['undo_json'], true) ?: [];
    $in = static fn(array $ids): string => implode(',', array_map('intval', $ids)) ?: '0';
    if (!empty($u['obs'])) { $pdo->exec('DELETE FROM animal_observations WHERE id IN (' . $in($u['obs']) . ')'); }
    if (!empty($u['health'])) { $pdo->exec('DELETE FROM animal_health WHERE id IN (' . $in($u['health']) . ')'); }
    if (!empty($u['created'])) { $pdo->exec('DELETE FROM sp2_place_moves WHERE id IN (' . $in($u['created']) . ')'); }
    if (!empty($u['closed'])) { $pdo->exec("UPDATE sp2_place_moves SET end_iso='' WHERE id IN (" . $in($u['closed']) . ')'); }
    if (!empty($u['pasture']) && sp2_has($pdo, 'pasture_moves')) { $pdo->exec('DELETE FROM pasture_moves WHERE id IN (' . $in($u['pasture']) . ')'); }
    if (!empty($u['closed_pasture']) && sp2_has($pdo, 'pasture_moves')) { $pdo->exec("UPDATE pasture_moves SET end_date='', end_iso='' WHERE id IN (" . $in($u['closed_pasture']) . ')'); }
    $pdo->prepare('UPDATE sp2_batches SET undone=1 WHERE id=?')->execute([$id]);
    log_change($pdo, 'sp2_batch', $id, 'update', 'Annulé : ' . (string) $b['summary']);
    return ['batch' => $id];
}

/** 📜 des bêtes citées dans un acte (inventaire, contrat, recensement agricole) pour une personne */
function sp2_beast_save(PDO $pdo, array $d): array
{
    $person = safe_int($d['person_id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM persons WHERE id=?'); $s->execute([$person]); if (!$s->fetchColumn()) { throw new RuntimeException('Fiche introuvable.'); } $s->closeCursor();
    $species = sp2_txt($d['species'] ?? '', 80); if ($species === '') { throw new RuntimeException('Dis quelles bêtes (ex. vaches, brebis, cheval).'); }
    $text = sp2_txt($d['date'] ?? '', 60);
    $year = sp2_int($d['year'] ?? null, 1000, 2100) ?? (preg_match('/(1[0-9]{3}|20[0-9]{2})/', $text, $m) ? (int) $m[1] : null);
    $act = safe_int($d['act_id'] ?? 0) ?: null;
    if ($act && sp2_has($pdo, 'act_transcriptions')) { $s = $pdo->prepare('SELECT 1 FROM act_transcriptions WHERE id=?'); $s->execute([$act]); if (!$s->fetchColumn()) { $act = null; } $s->closeCursor(); }
    $vals = [$person, $act, $year, $text, $species, sp2_int($d['count'] ?? null, 0, 1000000), sp2_txt($d['value'] ?? '', 120), sp2_txt($d['note'] ?? '', 100000)];
    $id = safe_int($d['id'] ?? 0);
    if ($id) { $s = $pdo->prepare('UPDATE sp2_beasts SET person_id=?, act_id=?, year=?, d_text=?, species=?, count=?, value=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=0'); $s->execute([...$vals, $id]); if (!$s->rowCount()) { throw new RuntimeException('Relevé introuvable.'); } }
    else { $pdo->prepare('INSERT INTO sp2_beasts(person_id, act_id, year, d_text, species, count, value, note) VALUES(?,?,?,?,?,?,?,?)')->execute($vals); $id = (int) $pdo->lastInsertId(); }
    log_change($pdo, 'person', $person, 'update', 'Bêtes relevées : ' . $species);
    return ['id' => $id];
}

/** 🗑 supprimer (deleted=1, le journal ne garde pas le contenu) ou ↶ remettre (deleted=0) */
function sp2_delete(PDO $pdo, array $d, bool $del): array
{
    $type = (string) ($d['type'] ?? ''); $id = safe_int($d['id'] ?? 0);
    if (!isset(SP2_TABLES[$type])) { throw new RuntimeException($del ? 'Rien à supprimer.' : 'Rien à remettre.'); }
    $t = SP2_TABLES[$type];
    $s = $pdo->prepare("UPDATE {$t} SET deleted=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted=?"); $s->execute([$del ? 1 : 0, $id, $del ? 0 : 1]);
    if (!$s->rowCount()) { throw new RuntimeException($del ? 'Déjà supprimé.' : 'Déjà remis.'); }
    if ($type === 'hatch' && $del && function_exists('sp_remind_clear')) { suivi_plus_schema($pdo); sp_remind_clear($pdo, ['key' => 'hatch:' . $id . ':candle']); sp_remind_clear($pdo, ['key' => 'hatch:' . $id . ':due']); }
    if ($type === 'task' && $del && function_exists('sp_remind_clear')) { suivi_plus_schema($pdo); sp_remind_clear($pdo, ['key' => 'task:' . $id]); }
    log_change($pdo, 'sp2_' . $type, $id, 'update', ($del ? 'Supprimé' : 'Remis') . ' (suivi des animaux, n°' . $id . ')'); // « update » : le contenu ne part pas au journal (l'adoptant non plus)
    return ['type' => $type, 'id' => $id];
}
