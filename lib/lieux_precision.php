<?php
declare(strict_types=1);

/**
 * LCNDA — 📍 Lieux : précision, vieilles cartes, homonymes (maquette validée : docs/design/lieux-precision-ocr-homonymes.html).
 *
 *  1. 📍 La précision d'un lieu : places.precision_level (exact, hameau, paroisse, commune, canton, departement, pays ; vide = inconnue,
 *     dessinée comme aujourd'hui). La colonne n'est ajoutée qu'à la première écriture (POST) ; un GET ne l'ajoute jamais : il la lit
 *     seulement si elle existe (PRAGMA table_info). L'app PROPOSE une valeur d'après la façon dont le lieu est écrit (lpr_guess), sans
 *     jamais l'enregistrer toute seule.
 *       GET  lieux_precision&ids=1,2,3            → {levels: {id: niveau}}           (les niveaux enregistrés, pour les cartes)
 *       GET  lieux_precision&id=N                 → {place: {id, name, level, guess: {level, why}}}
 *       GET  lieux_precision&unplaced=1&q=…       → {places: [...]}                    (lieux SANS position qui portent ce nom : 🔎 vieille carte)
 *       POST lieux_precision_set   {id, level}    → {before}                           (↶ Annuler : lieux_precision_undo)
 *       POST lieux_precision_place {id, lat, lon, level} → {before}                    (un lieu qui n'avait pas de position)
 *       POST lieux_precision_undo  {items: [before…]}
 *  3. 📍 Quel « Saint-Martin » ? : GET lieux_homonymes&name=…(&event_id | &person_id | &family_id)(&year)(&place_id)
 *     → {candidates: [{label, name, dept, insee, lat, lon, place_id, km, prob}], family: [[lat, lon]…], n_acts, span}
 *     Les communes du même nom (référentiel livré : table places des communes, contours commune_contours) classées d'après la
 *     distance aux AUTRES lieux de la famille (la personne, ses parents, conjoints, enfants) à ±30 ans de l'événement, pondérée par
 *     l'écart d'années. Jamais choisi tout seul. Mode consultation : ni vivant, ni fiche ni événement confidentiel dans le calcul.
 *  Rien ne part sur Internet. Textes : assets/i18n/src/lieux-precision.tsv. Écran : assets/js/lieux-precision.js. Essai : tests/test-lieux-precision.js.
 */

require_once __DIR__ . '/lieux_a_placer.php';

const LPR_LEVELS = ['exact', 'hameau', 'paroisse', 'commune', 'canton', 'departement', 'pays'];
/** le rayon d'incertitude (km) ; null = pas dessiné comme un point (listé sous la carte) */
const LPR_KM = ['exact' => 0.0, 'hameau' => 0.5, 'paroisse' => 4.0, 'commune' => 4.0, 'canton' => 12.0, 'departement' => null, 'pays' => null];
const LPR_YEARS = 30;

function lpr_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** la colonne existe-t-elle ? (lecture seule : un GET ne l'ajoute jamais) */
function lpr_has_col(PDO $pdo): bool
{
    static $memo = [];
    $k = spl_object_id($pdo);
    if (!empty($memo[$k])) { return true; }
    $s = $pdo->query('PRAGMA table_info(places)'); $cols = $s->fetchAll(PDO::FETCH_COLUMN, 1); $s->closeCursor();
    return $memo[$k] = in_array('precision_level', $cols, true);
}

/** écriture seulement : ajoute la colonne si elle manque */
function lpr_ensure(PDO $pdo): void
{
    if (!lpr_has_col($pdo)) { $pdo->exec("ALTER TABLE places ADD COLUMN precision_level TEXT NOT NULL DEFAULT ''"); }
}

function lpr_level(mixed $v): string
{
    $v = is_scalar($v) ? strtolower(trim((string) $v)) : '';
    if ($v === '') { return ''; }
    if (!in_array($v, LPR_LEVELS, true)) { throw new LcndaBadInput('Précision inconnue.'); }
    return $v;
}

/** le nom replié : minuscules, sans accents, « St » = « Saint » */
function lpr_fold(string $s): string { return lap_key($s); }

/**
 * Ce que l'app PROPOSE pour un lieu, d'après la façon dont il est écrit et ce qu'on en sait (jamais enregistré tout seul).
 * → ['level' => …, 'why' => code] ; codes : parish, canton, dept, country, hamlet, address, approx, name, none
 */
function lpr_guess(array $p): array
{
    $name = trim((string) ($p['name'] ?? '')); $n = lpr_fold($name);
    $county = lpr_fold((string) ($p['county'] ?? '')); $state = lpr_fold((string) ($p['state'] ?? '')); $country = lpr_fold((string) ($p['country'] ?? ''));
    if ($n === '') {
        if ($county !== '' || trim((string) ($p['admin2_code'] ?? '')) !== '' || $state !== '') { return ['level' => 'departement', 'why' => 'dept']; }
        return $country !== '' ? ['level' => 'pays', 'why' => 'country'] : ['level' => '', 'why' => 'none'];
    }
    if (preg_match('/^(paroisse|par|psse|prieure|eglise|chapelle|cure)\b/', $n) || str_contains($n, ' paroisse ')) { return ['level' => 'paroisse', 'why' => 'parish']; }
    if (preg_match('/^canton\b/', $n)) { return ['level' => 'canton', 'why' => 'canton']; }
    if (preg_match('/^(departement|dept|dpt)\b/', $n) || ($n === $county && $county !== '') || (function_exists('world_dept_codes') && isset(world_dept_codes()[world_fold($name)]) && !preg_match('/^\d[\dAB]\d{3}$/', (string) ($p['admin4_code'] ?? '')))) {
        return ['level' => 'departement', 'why' => 'dept'];
    }
    if (($n === $country && $country !== '') || in_array($n, ['france', 'italie', 'espagne', 'belgique', 'suisse', 'allemagne', 'angleterre', 'portugal', 'pologne', 'pays bas', 'algerie', 'canada', 'etats unis'], true)) { return ['level' => 'pays', 'why' => 'country']; }
    if (preg_match('/\d+\s*(bis|ter)?\s*,?\s*(rue|avenue|av|boulevard|bd|place|chemin|impasse|route|allee|quai|cours)\b/', $n)) { return ['level' => 'exact', 'why' => 'address']; }
    if (preg_match('/^(hameau|lieu dit|ld|village|ferme|domaine|moulin|chateau|mas|borie|chez|le mas|la borie|les|aux)\b/', $n) || preg_match('/^[^,]+,\s*[^,]+/u', $name)) { return ['level' => 'hameau', 'why' => 'hamlet']; }
    if (str_contains((string) ($p['description'] ?? ''), 'position approchée')) { return ['level' => 'commune', 'why' => 'approx']; }
    return ['level' => 'commune', 'why' => 'name'];
}

function lpr_ids(string $raw, int $max = 4000): array
{
    return array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $raw)), static fn($x) => $x > 0))), 0, $max);
}

/* ═════════════ GET ═════════════ */
function lpr_get(PDO $pdo, array $q): array
{
    $has = lpr_has_col($pdo);
    if (!empty($q['unplaced'])) { return lpr_unplaced($pdo, (string) ($q['q'] ?? '')); }
    if (isset($q['id'])) {
        $id = safe_int($q['id']);
        $s = $pdo->prepare('SELECT * FROM places WHERE id=?'); $s->execute([$id]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if (!$p) { throw new LcndaBadInput('Ce lieu n’existe plus.'); }
        $lat = $p['latitude'] ?? null; $lon = $p['longitude'] ?? null;
        return ['place' => ['id' => $id, 'name' => (string) $p['name'], 'county' => (string) ($p['county'] ?? ''), 'country' => (string) ($p['country'] ?? ''),
            'level' => $has ? (string) ($p['precision_level'] ?? '') : '', 'guess' => lpr_guess($p),
            'placed' => is_numeric($lat) && is_numeric($lon) && !((float) $lat == 0.0 && (float) $lon == 0.0)], 'km' => LPR_KM];
    }
    $ids = lpr_ids((string) ($q['ids'] ?? ''));
    $out = [];
    if ($has && $ids) {
        foreach (array_chunk($ids, 500) as $chunk) {
            $s = $pdo->query("SELECT id, precision_level FROM places WHERE precision_level<>'' AND id IN (" . implode(',', $chunk) . ')');
            foreach ($s as $r) { $out[(string) (int) $r['id']] = (string) $r['precision_level']; }
            $s->closeCursor();
        }
    }
    return ['levels' => (object) $out, 'km' => LPR_KM];
}

/** 🔎 vieille carte : les lieux de la base SANS position dont le nom ressemble au mot lu (à « Utiliser cet endroit ») */
function lpr_unplaced(PDO $pdo, string $q): array
{
    $k = lpr_fold(mb_substr($q, 0, 120));
    if (mb_strlen($k) < 2) { return ['places' => []]; }
    $out = [];
    $s = $pdo->query("SELECT pl.id, pl.name, pl.county, pl.country, (SELECT count(*) FROM events e WHERE e.place_id=pl.id) AS n FROM places pl
        WHERE (pl.latitude IS NULL OR pl.longitude IS NULL OR (pl.latitude=0 AND pl.longitude=0)) AND trim(COALESCE(pl.name,''))<>'' LIMIT 20000");
    foreach ($s as $p) {
        [$main] = lap_parse((string) $p['name'], $p);
        $pk = lpr_fold($main);
        if ($pk === '' || !($pk === $k || lap_close($pk, $k) || str_contains($pk, $k) && mb_strlen($k) >= 4)) { continue; }
        $out[] = ['id' => (int) $p['id'], 'name' => mb_substr((string) $p['name'], 0, 120), 'county' => mb_substr((string) $p['county'], 0, 60), 'events' => (int) $p['n']];
        if (count($out) >= 12) { break; }
    }
    $s->closeCursor();
    return ['places' => $out];
}

/* ═════════════ POST (dans handle_write : journal, transaction, mode consultation et verrou respectés) ═════════════ */
function lpr_set(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $level = lpr_level($d['level'] ?? '');
    lpr_ensure($pdo);
    $s = $pdo->prepare('SELECT id, name, precision_level FROM places WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new LcndaBadInput('Ce lieu n’existe plus.'); }
    $pdo->prepare('UPDATE places SET precision_level=? WHERE id=?')->execute([$level, $id]);
    log_change($pdo, 'place', $id, 'update', 'Précision du lieu : ' . $b['name'] . ' (' . ($level ?: 'inconnue') . ')', ['precision_level' => $b['precision_level']], ['precision_level' => $level]);
    return ['before' => ['id' => $id, 'level' => (string) $b['precision_level']], 'level' => $level];
}

function lpr_place(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0); $level = lpr_level($d['level'] ?? 'hameau') ?: 'hameau';
    $lat = h_coord($d['lat'] ?? null, 90); $lon = h_coord($d['lon'] ?? null, 180);
    if ($lat === null || $lon === null || ($lat == 0.0 && $lon == 0.0)) { throw new LcndaBadInput('Coordonnées invalides.'); }
    lpr_ensure($pdo);
    $s = $pdo->prepare('SELECT id, name, latitude, longitude, precision_level FROM places WHERE id=?'); $s->execute([$id]); $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { throw new LcndaBadInput('Ce lieu n’existe plus.'); }
    if (is_numeric($b['latitude']) && is_numeric($b['longitude']) && !((float) $b['latitude'] == 0.0 && (float) $b['longitude'] == 0.0)) { throw new LcndaBadInput('Ce lieu a déjà une position : rien n’a été changé.'); }
    $pdo->prepare('UPDATE places SET latitude=?, longitude=?, precision_level=? WHERE id=?')->execute([round($lat, 6), round($lon, 6), $level, $id]);
    log_change($pdo, 'place', $id, 'update', 'Lieu placé d’après une vieille carte : ' . $b['name'], $b, ['latitude' => $lat, 'longitude' => $lon, 'precision_level' => $level]);
    return ['before' => ['id' => $id, 'lat' => $b['latitude'], 'lon' => $b['longitude'], 'level' => (string) $b['precision_level'], 'coords' => true], 'name' => (string) $b['name']];
}

function lpr_undo(PDO $pdo, array $d): array
{
    $items = is_array($d['items'] ?? null) ? array_slice($d['items'], 0, 500) : [];
    lpr_ensure($pdo); $n = 0;
    foreach ($items as $it) {
        if (!is_array($it)) { continue; }
        $id = safe_int($it['id'] ?? 0); if (!$id) { continue; }
        $level = lpr_level($it['level'] ?? '');
        if (!empty($it['coords'])) {
            $lat = ($it['lat'] ?? null) === null || $it['lat'] === '' ? null : h_coord($it['lat'], 90); $lon = ($it['lon'] ?? null) === null || $it['lon'] === '' ? null : h_coord($it['lon'], 180);
            $pdo->prepare('UPDATE places SET latitude=?, longitude=?, precision_level=? WHERE id=?')->execute([$lat, $lon, $level, $id]);
        } else {
            $pdo->prepare('UPDATE places SET precision_level=? WHERE id=?')->execute([$level, $id]);
        }
        log_change($pdo, 'place', $id, 'update', 'Lieu remis comme avant (↶ Annuler)', null, ['precision_level' => $level]);
        $n++;
    }
    return ['n' => $n];
}

/* ═════════════ 📍 Quel « Saint-Martin » ? ═════════════ */
function lpr_cols(PDO $pdo, string $table): array
{
    static $memo = [];
    if (!isset($memo[$table])) { $s = $pdo->query('PRAGMA table_info(' . $table . ')'); $memo[$table] = $s->fetchAll(PDO::FETCH_COLUMN, 1); $s->closeCursor(); }
    return $memo[$table];
}

/** les personnes de départ (l'événement, la personne, le couple) → elles, leurs parents, conjoints et enfants */
function lpr_family(PDO $pdo, array $q, ?int &$year, int &$skipEvent): array
{
    $start = [];
    $skipEvent = safe_int($q['event_id'] ?? 0);
    if ($skipEvent) {
        $s = $pdo->prepare('SELECT person_id, family_id, year FROM events WHERE id=?'); $s->execute([$skipEvent]); $e = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($e) { if ($e['person_id']) { $start[] = (int) $e['person_id']; } if ($e['family_id']) { $q['family_id'] = $e['family_id']; } if ($year === null && $e['year'] !== null) { $year = (int) $e['year']; } }
    }
    if (safe_int($q['person_id'] ?? 0)) { $start[] = safe_int($q['person_id']); }
    if ($fid = safe_int($q['family_id'] ?? 0)) {
        $s = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([$fid]); $f = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        foreach (['partner1_id', 'partner2_id'] as $c) { if ($f && $f[$c]) { $start[] = (int) $f[$c]; } }
    }
    if (!$start && ($plc = safe_int($q['place_id'] ?? 0))) { // 📍 Lieux à placer : les personnes des événements de ce lieu ; l'année du milieu
        $s = $pdo->prepare('SELECT e.person_id, f.partner1_id, f.partner2_id, e.year FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.place_id=? LIMIT 400'); $s->execute([$plc]);
        $ys = [];
        foreach ($s as $r) { foreach (['person_id', 'partner1_id', 'partner2_id'] as $c) { if ($r[$c]) { $start[] = (int) $r[$c]; } } if ($r['year'] !== null && (int) $r['year'] > 0) { $ys[] = (int) $r['year']; } }
        $s->closeCursor();
        if ($year === null && $ys) { sort($ys); $year = $ys[intdiv(count($ys), 2)]; }
    }
    $start = array_values(array_unique(array_filter($start)));
    if (!$start) { return []; }
    $in = implode(',', $start); $all = array_fill_keys($start, true);
    $sqls = [
        "SELECT f.partner1_id AS id FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id IN ($in)",
        "SELECT f.partner2_id AS id FROM family_children c JOIN families f ON f.id=c.family_id WHERE c.child_id IN ($in)",
        "SELECT CASE WHEN partner1_id IN ($in) THEN partner2_id ELSE partner1_id END AS id FROM families WHERE partner1_id IN ($in) OR partner2_id IN ($in)",
        "SELECT c.child_id AS id FROM family_children c JOIN families f ON f.id=c.family_id WHERE f.partner1_id IN ($in) OR f.partner2_id IN ($in)",
    ];
    foreach ($sqls as $sql) { $s = $pdo->query($sql); foreach ($s as $r) { if ($r['id']) { $all[(int) $r['id']] = true; } } $s->closeCursor(); }
    return array_keys($all);
}

/** les lieux placés des événements de ces personnes, à ±30 ans : [[lat, lon, poids], …] */
function lpr_family_points(PDO $pdo, array $persons, ?int $year, int $skipEvent): array
{
    if (!$persons) { return []; }
    $kiosk = lpr_kiosk();
    $hidden = [];
    if ($kiosk) { require_once __DIR__ . '/cartes_plus.php'; $hidden = cp_hidden($pdo); }
    $persons = array_values(array_filter($persons, static fn($p) => !isset($hidden[$p])));
    if (!$persons) { return []; }
    $in = implode(',', array_map('intval', array_slice($persons, 0, 400)));
    $priv = in_array('is_private', lpr_cols($pdo, 'events'), true) ? ($kiosk ? ' AND COALESCE(e.is_private,0)=0' : '') : '';
    if ($kiosk && $hidden) { // ni l'événement d'un couple avec un vivant ou une fiche confidentielle (son mariage, son lieu)
        $hid = implode(',', array_map('intval', array_keys($hidden)));
        $priv .= " AND (e.family_id IS NULL OR e.family_id NOT IN (SELECT id FROM families WHERE partner1_id IN ($hid) OR partner2_id IN ($hid)))";
    }
    $sql = "SELECT e.id, e.year, p.latitude AS lat, p.longitude AS lon FROM events e JOIN places p ON p.id=e.place_id
        WHERE (e.person_id IN ($in) OR e.family_id IN (SELECT id FROM families WHERE partner1_id IN ($in) OR partner2_id IN ($in)))
          AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL AND NOT (p.latitude=0 AND p.longitude=0){$priv} LIMIT 5000";
    $out = []; $s = $pdo->query($sql);
    foreach ($s as $r) {
        if ((int) $r['id'] === $skipEvent) { continue; }
        $y = $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null;
        if ($year !== null && $y !== null && abs($y - $year) > LPR_YEARS) { continue; }
        $w = $year === null || $y === null ? .3 : 1 / (1 + abs($y - $year) / 10);
        $out[] = [(float) $r['lat'], (float) $r['lon'], $w, $y];
    }
    $s->closeCursor();
    return $out;
}

function lpr_homonymes(PDO $pdo, array $q): array
{
    $raw = mb_substr(trim((string) ($q['name'] ?? '')), 0, 120);
    [$main, $dep] = lap_parse($raw, []);
    $key = lpr_fold($main);
    if (mb_strlen($key) < 2) { return ['candidates' => [], 'family' => [], 'n_acts' => 0]; }
    $year = isset($q['year']) && is_numeric($q['year']) && (int) $q['year'] > 0 ? (int) $q['year'] : null;
    $skip = 0;
    $fam = lpr_family_points($pdo, lpr_family($pdo, $q, $year, $skip), $year, $skip);
    // les communes de ce nom : le référentiel livré (places : communes et lieux de la base) et les contours des communes
    $cands = [];
    $add = static function (array $c) use (&$cands): void {
        $k = $c['insee'] !== '' ? 'i' . $c['insee'] : sprintf('c%.2f,%.2f', $c['lat'], $c['lon']);
        if (isset($cands[$k])) { if (!$cands[$k]['place_id'] && $c['place_id']) { $cands[$k]['place_id'] = $c['place_id']; $cands[$k]['label'] = $c['label']; } return; }
        $cands[$k] = $c;
    };
    // tri grossier par la première lettre (une lettre accentuée ou un autre alphabet : gardé), puis la comparaison exacte du nom replié
    $s = $pdo->prepare("SELECT id, name, county, country, admin2_code, admin4_code, latitude, longitude FROM places
        WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND NOT (latitude=0 AND longitude=0) AND trim(COALESCE(name,''))<>''
          AND (name LIKE ? OR substr(trim(name),1,1) NOT GLOB '[A-Za-z]') LIMIT 60000");
    $s->execute([substr($key, 0, 1) . '%']);
    foreach ($s as $p) {
        [$pm] = lap_parse((string) $p['name'], $p);
        if (lpr_fold($pm) !== $key) { continue; }
        $insee = preg_match('/^\d[\dAB]\d{3}$/', (string) $p['admin4_code']) ? (string) $p['admin4_code'] : '';
        $d = $insee !== '' ? lap_dept_of($insee) : (string) ($p['admin2_code'] ?? '');
        $where = trim((string) $p['county']) !== '' ? trim((string) $p['county']) . ($d !== '' ? ' (' . $d . ')' : '') : ($d !== '' ? '(' . $d . ')' : trim((string) $p['country']));
        $add(['name' => (string) $p['name'], 'label' => trim((string) $p['name']) . ($where !== '' ? ', ' . $where : ''), 'where' => $where, 'dept' => $d, 'insee' => $insee,
            'lat' => round((float) $p['latitude'], 5), 'lon' => round((float) $p['longitude'], 5), 'place_id' => (int) $p['id']]);
    }
    $s->closeCursor();
    foreach (lap_communes($pdo)['by'][$key] ?? [] as $c) {
        $add(['name' => (string) $c['name'], 'label' => $c['name'] . ($c['dept'] !== '' ? ' (' . $c['dept'] . ')' : ''), 'where' => $c['dept'] !== '' ? '(' . $c['dept'] . ')' : '', 'dept' => (string) $c['dept'],
            'insee' => (string) $c['insee'], 'lat' => round((float) $c['lat'], 5), 'lon' => round((float) $c['lon'], 5), 'place_id' => 0]);
    }
    $cands = array_values($cands);
    if ($dep !== '') { $inDep = array_values(array_filter($cands, static fn($c) => $c['dept'] === $dep)); if ($inDep) { $cands = $inDep; } }
    // le classement : distance moyenne pondérée aux autres actes (bornée à 300 km), puis une probabilité exp(-d / 25 km)
    $wsum = array_sum(array_column($fam, 2));
    foreach ($cands as &$c) {
        if ($fam && $wsum > 0) { $t = 0.0; foreach ($fam as [$la, $lo, $w]) { $t += $w * min(300.0, h_distance_km($la, $lo, $c['lat'], $c['lon'])); } $c['km'] = (int) round($t / $wsum); }
        else { $c['km'] = null; }
    }
    unset($c);
    $scores = array_map(static fn($c) => $c['km'] === null ? 1.0 : exp(-$c['km'] / 25), $cands); $tot = array_sum($scores) ?: 1;
    foreach ($cands as $i => &$c) { $c['prob'] = (int) round(100 * $scores[$i] / $tot); }
    unset($c);
    usort($cands, static fn($a, $b) => $b['prob'] <=> $a['prob'] ?: ($a['km'] ?? 9999) <=> ($b['km'] ?? 9999) ?: strcmp($a['label'], $b['label']));
    $years = array_values(array_filter(array_column($fam, 3), static fn($y) => $y !== null));
    return ['name' => $main, 'candidates' => array_slice($cands, 0, 40), 'family' => array_map(static fn($f) => [round($f[0], 3), round($f[1], 3)], array_slice($fam, 0, 300)),
        'n_acts' => count($fam), 'year' => $year, 'span' => $year !== null ? [$year - LPR_YEARS, $year + LPR_YEARS] : ($years ? [min($years), max($years)] : null)];
}

/** GET : lieux_precision, lieux_homonymes */
function lpr_api_get(PDO $pdo, string $action, array $q): never
{
    try { json_response($action === 'lieux_homonymes' ? lpr_homonymes($pdo, $q) : lpr_get($pdo, $q)); }
    catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}
