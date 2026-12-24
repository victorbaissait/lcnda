<?php
declare(strict_types=1);

/**
 * 🌿 Suivi des animaux, faune et nature (maquette validée docs/design/suivi-animaux-complet.html) :
 *  🪺 nichoirs (un nichoir = un site de suivi de sorte « nichoir » ; une saison par année),
 *  🌸 dates d'arrivée (phénologie : des événements choisis, une date par année),
 *  🐠 aquarium, terrarium, bassin (un bac = un site de suivi de sorte « aquarium », « terrarium » ou « bassin » ; mesures,
 *     changements d'eau ; mues des reptiles par animal),
 *  📒 registre des entrées et sorties (lignes saisies + ce qui se calcule depuis les fiches : naissance, décès, maîtres).
 *  🐦 Les oiseaux du jardin s'appuient sur les comptages existants (track_counts) : rien n'est copié ici.
 *  🧾 L'export Darwin Core se fabrique dans la page (assets/js/heritage-suivi-nature.js) : rien n'est envoyé.
 *
 * GET  api.php?action=suivi_nature&op=overview  — lecture seule : une table jamais créée se lit comme vide (db_table_exists).
 * POST api.php?action=suivi_nature_write {op: …} — dans handle_write (transaction ; mode consultation et invités refusés).
 * Les tables sont créées à la demande, dans les écritures seulement.
 * Vie privée : les noms des acheteurs, vendeurs et maîtres (party) ne sortent pas pour un invité ou en consultation.
 */

const SN_TABLES = ['nest' => 'sn_nest_seasons', 'pheno_event' => 'sn_pheno_events', 'pheno_date' => 'sn_pheno_dates', 'measure' => 'sn_tank_measures',
    'change' => 'sn_tank_changes', 'molt' => 'sn_molts', 'register' => 'sn_register'];
const SN_REGISTER_KINDS = ['naissance', 'achat', 'vente', 'cession', 'deces', 'entree', 'sortie', 'autre'];
const SN_CHANGE_KINDS = ['eau', 'filtre', 'nettoyage', 'autre'];

function sn_schema(PDO $pdo): void
{
    static $done = null;
    if ($done === $pdo) { return; }
    $done = $pdo;
    $ts = 'created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP';
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_nest_seasons (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL, year INTEGER NOT NULL,
        occupied INTEGER, species TEXT NOT NULL DEFAULT '', species_la TEXT NOT NULL DEFAULT '', eggs INTEGER, hatched INTEGER, fledged INTEGER,
        first_egg TEXT NOT NULL DEFAULT '', hatch_date TEXT NOT NULL DEFAULT '', fledge_date TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sn_nest_site ON sn_nest_seasons(site_id, year)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_pheno_events (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL DEFAULT '', icon TEXT NOT NULL DEFAULT '',
        species TEXT NOT NULL DEFAULT '', species_la TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0, $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_pheno_dates (id INTEGER PRIMARY KEY AUTOINCREMENT, event_id INTEGER NOT NULL, year INTEGER NOT NULL,
        iso TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', $ts, UNIQUE(event_id, year))");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_tank_measures (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL, iso TEXT NOT NULL DEFAULT '',
        time TEXT NOT NULL DEFAULT '', param TEXT NOT NULL DEFAULT '', value REAL, unit TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_sn_measures_site ON sn_tank_measures(site_id, iso)');
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_tank_changes (id INTEGER PRIMARY KEY AUTOINCREMENT, site_id INTEGER NOT NULL, iso TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'eau', percent REAL, note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_molts (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER NOT NULL, iso TEXT NOT NULL DEFAULT '',
        complete INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', $ts)");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sn_register (id INTEGER PRIMARY KEY AUTOINCREMENT, pet_id INTEGER, kind TEXT NOT NULL DEFAULT 'autre',
        iso TEXT NOT NULL DEFAULT '', species TEXT NOT NULL DEFAULT '', ident TEXT NOT NULL DEFAULT '', count INTEGER NOT NULL DEFAULT 1,
        party TEXT NOT NULL DEFAULT '', party_private INTEGER NOT NULL DEFAULT 1, note TEXT NOT NULL DEFAULT '', $ts)");
}

/* ───────────── petites aides ───────────── */
function sn_txt(mixed $v, int $max): string { return mb_substr(trim(str_replace("\0", '', (string) (is_scalar($v) ? $v : ''))), 0, $max); }
function sn_int(mixed $v, int $min = 0, int $max = 100000): ?int
{
    if ($v === null || $v === '' || !is_numeric($v)) { return null; }
    return max($min, min($max, (int) $v));
}
function sn_num(mixed $v): ?float
{
    if ($v === null || $v === '' || !is_scalar($v)) { return null; }
    $s = str_replace([',', ' ', "\u{202F}", "\u{00A0}"], ['.', '', '', ''], (string) $v);
    return is_numeric($s) && is_finite((float) $s) ? (float) $s : null;
}
/** une date lisible (« 12 mai 2026 », « 12/05/2026 », « 2026-05-12 ») → « 2026-05-12 » ; sinon une erreur claire */
function sn_iso(mixed $v, bool $required = true): string
{
    $t = sn_txt($v, 60);
    if ($t === '') { if ($required) { throw new RuntimeException('Donne la date.'); } return ''; }
    if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $t)) { return $t; }
    $i = function_exists('suivi_iso') ? suivi_iso($t) : '';
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $i)) { throw new RuntimeException('Date pas comprise : écris-la comme « 12/05/2026 ».'); }
    return $i;
}
function sn_ro(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function sn_site_ok(PDO $pdo, int $id): int
{
    $s = $pdo->prepare('SELECT 1 FROM track_sites WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new RuntimeException('Ce site de suivi n’existe plus.'); }
    return $id;
}
function sn_pet_ok(PDO $pdo, int $id, bool $required = true): ?int
{
    if ($id <= 0) { if ($required) { throw new RuntimeException('Choisis l’animal.'); } return null; }
    $s = $pdo->prepare('SELECT 1 FROM pets WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new RuntimeException('Cet animal n’existe plus.'); }
    return $id;
}
function sn_rows(PDO $pdo, string $table, string $order): array
{
    if (!in_array($table, SN_TABLES, true) || !db_table_exists($pdo, $table)) { return []; }
    $s = $pdo->query("SELECT * FROM {$table} ORDER BY {$order}");
    $r = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    return $r;
}
/** une date de fiche (« 12/05/2019 », « mai 2019 », « 2019 ») → ISO (même partielle) */
function sn_any_iso(string $t): string
{
    $t = trim($t); if ($t === '') { return ''; }
    if (preg_match('/^\d{4}(-\d{2}(-\d{2})?)?$/', $t)) { return $t; }
    return function_exists('suivi_iso') ? suivi_iso($t) : '';
}

/* ───────────── lecture (GET : rien n'est écrit) ───────────── */
function sn_get(PDO $pdo, array $get): array
{
    $op = (string) ($get['op'] ?? 'overview');
    return match ($op) {
        'overview' => sn_overview($pdo),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

function sn_overview(PDO $pdo): array
{
    $ro = sn_ro();
    $int = static fn($v) => $v === null ? null : (int) $v;
    $nests = array_map(static fn($r) => ['id' => (int) $r['id'], 'site_id' => (int) $r['site_id'], 'year' => (int) $r['year'], 'occupied' => $r['occupied'] === null ? null : (bool) $r['occupied'],
        'species' => (string) $r['species'], 'species_la' => (string) $r['species_la'], 'eggs' => $int($r['eggs']), 'hatched' => $int($r['hatched']), 'fledged' => $int($r['fledged']),
        'first_egg' => (string) $r['first_egg'], 'hatch_date' => (string) $r['hatch_date'], 'fledge_date' => (string) $r['fledge_date'], 'note' => (string) $r['note']], sn_rows($pdo, 'sn_nest_seasons', 'site_id, year'));
    $events = array_map(static fn($r) => ['id' => (int) $r['id'], 'label' => (string) $r['label'], 'icon' => (string) $r['icon'], 'species' => (string) $r['species'], 'species_la' => (string) $r['species_la'], 'sort' => (int) $r['sort']],
        sn_rows($pdo, 'sn_pheno_events', 'sort, id'));
    $dates = array_map(static fn($r) => ['id' => (int) $r['id'], 'event_id' => (int) $r['event_id'], 'year' => (int) $r['year'], 'iso' => (string) $r['iso'], 'note' => (string) $r['note']],
        sn_rows($pdo, 'sn_pheno_dates', 'event_id, year'));
    $measures = array_map(static fn($r) => ['id' => (int) $r['id'], 'site_id' => (int) $r['site_id'], 'iso' => (string) $r['iso'], 'time' => (string) $r['time'], 'param' => (string) $r['param'],
        'value' => $r['value'] === null ? null : (float) $r['value'], 'unit' => (string) $r['unit']], sn_rows($pdo, 'sn_tank_measures', 'site_id, iso, time, id'));
    $changes = array_map(static fn($r) => ['id' => (int) $r['id'], 'site_id' => (int) $r['site_id'], 'iso' => (string) $r['iso'], 'kind' => (string) $r['kind'],
        'percent' => $r['percent'] === null ? null : (float) $r['percent'], 'note' => (string) $r['note']], sn_rows($pdo, 'sn_tank_changes', 'site_id, iso, id'));
    $molts = array_map(static fn($r) => ['id' => (int) $r['id'], 'pet_id' => (int) $r['pet_id'], 'iso' => (string) $r['iso'], 'complete' => (bool) $r['complete'], 'note' => (string) $r['note']],
        sn_rows($pdo, 'sn_molts', 'pet_id, iso, id'));
    $register = array_map(static fn($r) => sn_register_out($r, $ro), sn_rows($pdo, 'sn_register', 'iso, id'));
    $catalog = [];
    try {
        if (!function_exists('esp_catalog_all')) { require_once __DIR__ . '/especes_pack.php'; }
        foreach (esp_catalog_all()['animal'] ?? [] as $e) { $catalog[] = ['fr' => (string) ($e['fr'] ?? ''), 'la' => (string) ($e['la'] ?? ''), 'cat' => (string) ($e['cat'] ?? '')]; }
    } catch (Throwable) { /* le catalogue livré manque : la saisie reste libre */ }
    return ['nests' => $nests, 'pheno_events' => $events, 'pheno_dates' => $dates, 'measures' => $measures, 'changes' => $changes, 'molts' => $molts,
        'register' => $register, 'register_auto' => sn_register_auto($pdo, $ro), 'catalog' => $catalog, 'ro' => $ro];
}

function sn_register_out(array $r, bool $ro): array
{
    $priv = (bool) $r['party_private'];
    return ['id' => (int) $r['id'], 'pet_id' => $r['pet_id'] ? (int) $r['pet_id'] : null, 'kind' => (string) $r['kind'], 'iso' => (string) $r['iso'], 'species' => (string) $r['species'],
        'ident' => (string) $r['ident'], 'count' => (int) $r['count'], 'party' => $priv && $ro ? '' : (string) $r['party'], 'party_private' => $priv, 'party_masked' => $priv && $ro && $r['party'] !== '',
        'note' => (string) $r['note'], 'auto' => false];
}

/** Ce qui se calcule depuis les fiches : naissance, décès, arrivée chez un maître (from) et départ (to). Les noms des maîtres sont privés. */
function sn_register_auto(PDO $pdo, bool $ro): array
{
    if (!db_table_exists($pdo, 'pets') || !function_exists('pets_list')) { return []; }
    $out = [];
    $s = $pdo->query('SELECT id, data_json, person_id FROM pets ORDER BY id');
    $rows = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
    $facts = function_exists('pet_facts') ? pet_facts($pdo, array_column($rows, 'person_id')) : [];
    foreach ($rows as $r) {
        $d = json_decode((string) $r['data_json'], true) ?: [];
        if (function_exists('pet_overlay')) { $d = pet_overlay($d, $facts[(int) $r['person_id']] ?? null); }
        $id = (int) $r['id']; $sp = (string) ($d['species'] ?? '');
        $ident = trim((string) ($d['microchip'] ?? '')) ?: trim((string) ($d['tattoo'] ?? '')) ?: trim((string) ($d['ueln'] ?? ''));
        $base = ['id' => 0, 'pet_id' => $id, 'species' => $sp, 'ident' => $ident, 'count' => 1, 'note' => '', 'auto' => true, 'party_private' => true];
        if (($b = sn_any_iso((string) ($d['birth_date'] ?? ''))) !== '') { $out[] = $base + ['kind' => 'naissance', 'iso' => $b, 'party' => '', 'party_masked' => false, 'akey' => "b$id"]; }
        if (($x = sn_any_iso((string) ($d['death_date'] ?? ''))) !== '') { $out[] = $base + ['kind' => 'deces', 'iso' => $x, 'party' => '', 'party_masked' => false, 'akey' => "d$id"]; }
        foreach (array_values(is_array($d['owners'] ?? null) ? $d['owners'] : []) as $k => $o) {
            if (!is_array($o)) { continue; }
            $name = trim((string) ($o['name'] ?? ''));
            if (!$name && !empty($o['person_id']) && isset($facts[(int) $o['person_id']])) { $name = $facts[(int) $o['person_id']]['name']; }
            foreach ([['from', 'entree'], ['to', 'sortie']] as [$f, $kind]) {
                $i = sn_any_iso((string) ($o[$f] ?? ''));
                if ($i === '') { continue; }
                $out[] = $base + ['kind' => $kind, 'iso' => $i, 'party' => $ro ? '' : $name, 'party_masked' => $ro && $name !== '', 'akey' => "o{$id}_{$k}_$f"];
            }
        }
    }
    usort($out, static fn($a, $b) => strcmp($a['iso'], $b['iso']));
    return $out;
}

/* ───────────── écritures (POST) ───────────── */
function sn_write(PDO $pdo, array $d): array
{
    sn_schema($pdo);
    if (function_exists('suivi_schema')) { suivi_schema($pdo); }
    $op = (string) ($d['op'] ?? '');
    return match ($op) {
        'save_nest' => sn_save_nest($pdo, $d),
        'save_pheno_event' => sn_save_pheno_event($pdo, $d),
        'save_pheno_date' => sn_save_pheno_date($pdo, $d),
        'save_measure' => sn_save_measure($pdo, $d),
        'save_change' => sn_save_change($pdo, $d),
        'save_molt' => sn_save_molt($pdo, $d),
        'save_register' => sn_save_register($pdo, $d),
        'delete' => sn_delete($pdo, $d),
        'restore' => sn_restore($pdo, $d),
        default => throw new RuntimeException('Action inconnue.'),
    };
}

/** insère ou met à jour une ligne ; renvoie {id} */
function sn_put(PDO $pdo, string $table, int $id, array $row): array
{
    if (!in_array($table, SN_TABLES, true)) { throw new RuntimeException('Table inconnue.'); }
    $cols = array_keys($row);
    if ($id > 0) {
        $s = $pdo->prepare("UPDATE {$table} SET " . implode(', ', array_map(static fn($c) => "$c=?", $cols)) . ', updated_at=CURRENT_TIMESTAMP WHERE id=?');
        $s->execute([...array_values($row), $id]);
        if (!$s->rowCount()) { throw new RuntimeException('Cette ligne n’existe plus.'); }
        return ['id' => $id];
    }
    $s = $pdo->prepare("INSERT INTO {$table} (" . implode(', ', $cols) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')');
    $s->execute(array_values($row));
    return ['id' => (int) $pdo->lastInsertId()];
}

function sn_save_nest(PDO $pdo, array $d): array
{
    $site = sn_site_ok($pdo, safe_int($d['site_id'] ?? 0));
    $year = sn_int($d['year'] ?? null, 1800, 2200); if ($year === null) { throw new RuntimeException('Donne l’année de la saison.'); }
    $occ = $d['occupied'] ?? null;
    $occupied = $occ === null || $occ === '' ? null : (in_array($occ, [true, 1, '1', 'oui', 'yes', 'true'], true) ? 1 : 0);
    $row = ['site_id' => $site, 'year' => $year, 'occupied' => $occupied, 'species' => sn_txt($d['species'] ?? '', 160), 'species_la' => sn_txt($d['species_la'] ?? '', 160),
        'eggs' => sn_int($d['eggs'] ?? null, 0, 99), 'hatched' => sn_int($d['hatched'] ?? null, 0, 99), 'fledged' => sn_int($d['fledged'] ?? null, 0, 99),
        'first_egg' => sn_iso($d['first_egg'] ?? '', false), 'hatch_date' => sn_iso($d['hatch_date'] ?? '', false), 'fledge_date' => sn_iso($d['fledge_date'] ?? '', false), 'note' => sn_txt($d['note'] ?? '', 100000)];
    if ($row['hatched'] !== null && $row['eggs'] !== null && $row['hatched'] > $row['eggs']) { throw new RuntimeException('Plus d’éclosions que d’œufs : vérifie les nombres.'); }
    if ($row['fledged'] !== null && $row['hatched'] !== null && $row['fledged'] > $row['hatched']) { throw new RuntimeException('Plus d’envols que d’éclosions : vérifie les nombres.'); }
    $id = safe_int($d['id'] ?? 0);
    if (!$id) { $s = $pdo->prepare('SELECT id FROM sn_nest_seasons WHERE site_id=? AND year=?'); $s->execute([$site, $year]); $id = (int) $s->fetchColumn(); $s->closeCursor(); }
    return sn_put($pdo, 'sn_nest_seasons', $id, $row);
}

function sn_save_pheno_event(PDO $pdo, array $d): array
{
    $label = sn_txt($d['label'] ?? '', 160); if ($label === '') { throw new RuntimeException('Donne un nom à l’événement (« Premières hirondelles »).'); }
    $id = safe_int($d['id'] ?? 0);
    $sort = sn_int($d['sort'] ?? null, 0, 100000);
    if ($sort === null) { $sort = $id ? 0 : (int) $pdo->query('SELECT COALESCE(MAX(sort), 0) + 1 FROM sn_pheno_events')->fetchColumn(); }
    $row = ['label' => $label, 'icon' => sn_txt($d['icon'] ?? '', 8), 'species' => sn_txt($d['species'] ?? '', 160), 'species_la' => sn_txt($d['species_la'] ?? '', 160)];
    if (!$id || isset($d['sort'])) { $row['sort'] = $sort; }
    return sn_put($pdo, 'sn_pheno_events', $id, $row);
}

function sn_save_pheno_date(PDO $pdo, array $d): array
{
    $ev = safe_int($d['event_id'] ?? 0);
    $s = $pdo->prepare('SELECT 1 FROM sn_pheno_events WHERE id=?'); $s->execute([$ev]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new RuntimeException('Cet événement n’existe plus.'); }
    $iso = sn_iso($d['date'] ?? ($d['iso'] ?? ''));
    $year = (int) substr($iso, 0, 4);
    $s = $pdo->prepare('SELECT id FROM sn_pheno_dates WHERE event_id=? AND year=?'); $s->execute([$ev, $year]); $id = (int) $s->fetchColumn(); $s->closeCursor();
    return sn_put($pdo, 'sn_pheno_dates', $id ?: safe_int($d['id'] ?? 0), ['event_id' => $ev, 'year' => $year, 'iso' => $iso, 'note' => sn_txt($d['note'] ?? '', 100000)]);
}

function sn_save_measure(PDO $pdo, array $d): array
{
    $site = sn_site_ok($pdo, safe_int($d['site_id'] ?? 0));
    $param = sn_txt($d['param'] ?? '', 60); if ($param === '') { throw new RuntimeException('Dis ce qui est mesuré (température, pH, nitrites…).'); }
    $v = sn_num($d['value'] ?? null); if ($v === null) { throw new RuntimeException('Donne la valeur mesurée (un nombre).'); }
    return sn_put($pdo, 'sn_tank_measures', safe_int($d['id'] ?? 0), ['site_id' => $site, 'iso' => sn_iso($d['date'] ?? ($d['iso'] ?? '')), 'time' => function_exists('suivi_time') ? suivi_time($d['time'] ?? '') : sn_txt($d['time'] ?? '', 20),
        'param' => $param, 'value' => $v, 'unit' => sn_txt($d['unit'] ?? '', 20)]);
}

function sn_save_change(PDO $pdo, array $d): array
{
    $site = sn_site_ok($pdo, safe_int($d['site_id'] ?? 0));
    $kind = in_array($d['kind'] ?? '', SN_CHANGE_KINDS, true) ? (string) $d['kind'] : 'eau';
    $p = sn_num($d['percent'] ?? null); if ($p !== null) { $p = max(0, min(100, $p)); }
    return sn_put($pdo, 'sn_tank_changes', safe_int($d['id'] ?? 0), ['site_id' => $site, 'iso' => sn_iso($d['date'] ?? ($d['iso'] ?? '')), 'kind' => $kind, 'percent' => $p, 'note' => sn_txt($d['note'] ?? '', 100000)]);
}

function sn_save_molt(PDO $pdo, array $d): array
{
    $pet = sn_pet_ok($pdo, safe_int($d['pet_id'] ?? 0));
    return sn_put($pdo, 'sn_molts', safe_int($d['id'] ?? 0), ['pet_id' => $pet, 'iso' => sn_iso($d['date'] ?? ($d['iso'] ?? '')), 'complete' => empty($d['partial']) ? 1 : 0, 'note' => sn_txt($d['note'] ?? '', 100000)]);
}

function sn_save_register(PDO $pdo, array $d): array
{
    $kind = in_array($d['kind'] ?? '', SN_REGISTER_KINDS, true) ? (string) $d['kind'] : throw new RuntimeException('Choisis le mouvement (naissance, achat, vente…).');
    $pet = sn_pet_ok($pdo, safe_int($d['pet_id'] ?? 0), false);
    $species = sn_txt($d['species'] ?? '', 120);
    if (!$pet && $species === '') { throw new RuntimeException('Choisis l’animal, ou écris l’espèce.'); }
    return sn_put($pdo, 'sn_register', safe_int($d['id'] ?? 0), ['pet_id' => $pet, 'kind' => $kind, 'iso' => sn_iso($d['date'] ?? ($d['iso'] ?? '')), 'species' => $species,
        'ident' => sn_txt($d['ident'] ?? '', 80), 'count' => sn_int($d['count'] ?? 1, 1, 100000) ?? 1, 'party' => sn_txt($d['party'] ?? '', 200),
        'party_private' => array_key_exists('party_private', $d) && empty($d['party_private']) ? 0 : 1, 'note' => sn_txt($d['note'] ?? '', 100000)]);
}

/** Supprimer : la ligne entière revient à la page, qui la renvoie pour « ↶ Annuler » (op restore). Un événement emporte ses dates. */
function sn_delete(PDO $pdo, array $d): array
{
    $table = SN_TABLES[(string) ($d['type'] ?? '')] ?? throw new RuntimeException('Sorte inconnue.');
    $id = safe_int($d['id'] ?? 0);
    $s = $pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $s->execute([$id]); $row = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$row) { throw new RuntimeException('Cette ligne n’existe plus.'); }
    $children = [];
    if ($table === 'sn_pheno_events') {
        $s = $pdo->prepare('SELECT * FROM sn_pheno_dates WHERE event_id=?'); $s->execute([$id]); $children = $s->fetchAll(PDO::FETCH_ASSOC); $s->closeCursor();
        $pdo->prepare('DELETE FROM sn_pheno_dates WHERE event_id=?')->execute([$id]);
    }
    $pdo->prepare("DELETE FROM {$table} WHERE id=?")->execute([$id]);
    return ['type' => (string) $d['type'], 'row' => $row, 'children' => $children];
}

function sn_restore(PDO $pdo, array $d): array
{
    $type = (string) ($d['type'] ?? '');
    $table = SN_TABLES[$type] ?? throw new RuntimeException('Sorte inconnue.');
    $put = static function (string $t, mixed $row) use ($pdo): void {
        if (!is_array($row)) { return; }
        $cols = array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name');
        $row = array_intersect_key($row, array_flip($cols));
        foreach ($row as $k => $v) { if (!is_scalar($v) && $v !== null) { throw new RuntimeException('Ligne à remettre illisible.'); } }
        if (!$row) { return; }
        $k = array_keys($row);
        $pdo->prepare("INSERT OR REPLACE INTO {$t} (" . implode(', ', $k) . ') VALUES (' . implode(', ', array_fill(0, count($k), '?')) . ')')->execute(array_values($row));
    };
    $put($table, $d['row'] ?? null);
    if ($table === 'sn_pheno_events') { foreach (is_array($d['children'] ?? null) ? array_slice($d['children'], 0, 500) : [] as $c) { $put('sn_pheno_dates', $c); } }
    return ['ok' => true];
}
