<?php
declare(strict_types=1);
/**
 * 🔎 Carte à dessiner — le petit PHP à part qui répond à une question SQL sur les calques d'UNE carte.
 *
 * Lancé par lib/carte_donnees.php (cd_child) dans un AUTRE processus, sans php.ini (-n), avec open_basedir, une mémoire bornée, et arrêté
 * de force au bout de quelques secondes : une question sans fin ne bloque donc jamais l'app. Ce programme ne connaît ni l'app, ni la base
 * de la famille : il ne reçoit que des données sur son entrée, les pose dans une base SQLite en mémoire, puis lit.
 *
 * Quatre verrous indépendants pour la question : une seule phrase, qui commence par SELECT / WITH / VALUES (cds_single) ; un filtre SQLite
 * (setAuthorizer) qui ne laisse passer que la lecture et des fonctions sans danger ; SQLite3Stmt::readOnly() ; PRAGMA query_only.
 *
 * Entrée (JSON) : {sql, max, layers: [{name, features: [{geometry, properties}]}]}
 * Sortie (JSON) : {ok, columns, rows, truncated} | {error, vars} (la phrase est traduite par cd_child)
 * Fonctions de lieu (géométries en GeoJSON, longueurs et surfaces sur la sphère de rayon 6 371 008,8 m) : st_area (m²), st_length (m), st_x, st_y,
 * st_distance (m, entre les centres), st_centroid, st_contains(zone, forme : son centre), st_within, st_makepoint(lon, lat), st_type ; annee(texte), sans_accent(texte).
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

const CDS_R = 6371008.8;
const CDS_MAX_COLS = 200;

/** une seule phrase de lecture ? '' si oui, sinon la raison */
function cds_single(string $sql): string
{
    if (strlen($sql) > 8000) { return 'La question est trop longue (8 000 signes au plus).'; }
    if (str_contains($sql, "\0")) { return 'La question contient un signe interdit.'; }
    // textes, noms entre guillemets et commentaires retirés : il ne reste que les mots de la question
    $bare = preg_replace('/\'(?:[^\']|\'\')*\'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]|--[^\n]*(?:\n|$)|\/\*.*?(?:\*\/|$)/s', ' ', $sql);
    if ($bare === null) { return 'La question n’a pas pu être lue.'; }
    $bare = trim($bare);
    if ($bare === '') { return 'Écris une question qui commence par SELECT.'; }
    if (!preg_match('/^(select|with|values)\b/i', $bare)) { return 'Seulement une question de lecture : elle commence par SELECT ou WITH.'; }
    if (preg_match('/;\s*\S/s', $bare)) { return 'Une seule question à la fois (un seul « ; », à la fin).'; }
    return '';
}

/* ── formes ── */
function cds_geom(mixed $t): ?array
{
    static $memo = [], $n = 0;
    if (!is_string($t) || $t === '') { return null; }
    if (isset($memo[$t])) { return $memo[$t]; }
    $g = json_decode($t, true, 12);
    if (!is_array($g) || !isset($g['type'], $g['coordinates']) || !is_array($g['coordinates'])) { return null; }
    if (++$n > 20000) { $memo = []; $n = 0; }
    return $memo[$t] = $g;
}
function cds_polys(?array $g): array { return match ($g['type'] ?? '') { 'Polygon' => [$g['coordinates']], 'MultiPolygon' => $g['coordinates'], default => [] }; }
function cds_lines(?array $g): array { return match ($g['type'] ?? '') { 'LineString' => [$g['coordinates']], 'MultiLineString' => $g['coordinates'], default => [] }; }
function cds_dist(array $a, array $b): float
{
    $r = M_PI / 180; $h = sin(($b[1] - $a[1]) * $r / 2) ** 2 + cos($a[1] * $r) * cos($b[1] * $r) * sin(($b[0] - $a[0]) * $r / 2) ** 2;
    return 2 * CDS_R * asin(min(1, sqrt($h)));
}
function cds_ring_area(array $ring): float
{
    $s = 0.0; $r = M_PI / 180; $n = count($ring);
    for ($i = 0; $i < $n; $i++) { $p = $ring[$i]; $q = $ring[($i + 1) % $n]; $s += ($q[0] - $p[0]) * $r * (2 + sin($p[1] * $r) + sin($q[1] * $r)); }
    return abs($s * CDS_R * CDS_R / 2);
}
function cds_area(?array $g): ?float
{
    if (!$g) { return null; }
    $a = 0.0; foreach (cds_polys($g) as $p) { foreach ($p as $i => $ring) { $a += ($i === 0 ? 1 : -1) * cds_ring_area($ring); } }
    return $a;
}
function cds_length(?array $g): ?float
{
    if (!$g) { return null; }
    $l = 0.0; foreach (cds_lines($g) ?: array_merge([], ...cds_polys($g)) as $c) { for ($i = 1, $n = count($c); $i < $n; $i++) { $l += cds_dist($c[$i - 1], $c[$i]); } }
    return $l;
}
function cds_centre(?array $g): ?array
{
    if (!$g) { return null; }
    if ($g['type'] === 'Point') { return $g['coordinates']; }
    if ($g['type'] === 'MultiPoint') { return $g['coordinates'][0] ?? null; }
    $P = cds_polys($g);
    if ($P) {
        usort($P, static fn($a, $b) => cds_ring_area($b[0] ?? []) <=> cds_ring_area($a[0] ?? [])); $ring = $P[0][0] ?? []; if (!$ring) { return null; }
        $a = $x = $y = 0.0; $o = $ring[0]; // autour du premier sommet : pas de perte de précision
        for ($i = 0, $n = count($ring); $i < $n; $i++) { $p = $ring[$i]; $q = $ring[($i + 1) % $n]; $px = $p[0] - $o[0]; $py = $p[1] - $o[1]; $qx = $q[0] - $o[0]; $qy = $q[1] - $o[1]; $k = $px * $qy - $qx * $py; $a += $k; $x += ($px + $qx) * $k; $y += ($py + $qy) * $k; }
        return abs($a) < 1e-18 ? $o : [$o[0] + $x / (3 * $a), $o[1] + $y / (3 * $a)];
    }
    $l = cds_lines($g)[0] ?? []; return $l ? $l[intdiv(count($l), 2)] : null;
}
function cds_in_ring(array $p, array $r): bool
{
    $c = false; for ($i = 0, $j = count($r) - 1; $i < count($r); $j = $i++) { $a = $r[$i]; $b = $r[$j]; if (($a[1] > $p[1]) !== ($b[1] > $p[1]) && $p[0] < ($b[0] - $a[0]) * ($p[1] - $a[1]) / ($b[1] - $a[1]) + $a[0]) { $c = !$c; } }
    return $c;
}
function cds_inside(?array $p, ?array $zone): bool
{
    if (!$p || !$zone) { return false; }
    foreach (cds_polys($zone) as $poly) { if (cds_in_ring($p, $poly[0] ?? [])) { foreach (array_slice($poly, 1) as $h) { if (cds_in_ring($p, $h)) { continue 2; } } return true; } }
    return false;
}

/* ── la question ── */
function cds_sql(array $in): array
{
    $sql = trim((string) ($in['sql'] ?? '')); $why = cds_single($sql); if ($why !== '') { return ['error' => $why]; }
    $max = max(1, min(20000, (int) ($in['max'] ?? 5000)));
    $db = new SQLite3(':memory:'); $db->enableExceptions(true);
    $db->exec('PRAGMA hard_heap_limit=268435456'); $db->exec('PRAGMA temp_store=2');
    $q = static fn(string $s): string => '"' . str_replace('"', '""', $s) . '"';
    foreach (array_slice((array) ($in['layers'] ?? []), 0, 40) as $L) {
        $cols = [];
        foreach ((array) ($L['features'] ?? []) as $f) { foreach ((array) ($f['properties'] ?? []) as $k => $v) { $lk = mb_strtolower((string) $k); if (!isset($cols[$lk]) && !in_array($lk, ['geom', 'fid', ''], true) && count($cols) < CDS_MAX_COLS) { $cols[$lk] = (string) $k; } } }
        $keys = array_values($cols); $t = $q((string) $L['name']);
        $db->exec("CREATE TABLE $t (" . implode(',', array_map($q, ['fid', ...$keys, 'geom'])) . ')');
        $st = $db->prepare("INSERT INTO $t VALUES (" . implode(',', array_fill(0, count($keys) + 2, '?')) . ')');
        $db->exec('BEGIN'); $i = 0;
        foreach ((array) ($L['features'] ?? []) as $f) {
            $p = (array) ($f['properties'] ?? []); $st->bindValue(1, ++$i, SQLITE3_INTEGER);
            foreach ($keys as $n => $k) {
                $v = $p[$k] ?? null; if (is_array($v)) { $v = json_encode($v, JSON_UNESCAPED_UNICODE); }
                $st->bindValue($n + 2, is_bool($v) ? (int) $v : $v, match (true) { is_int($v), is_bool($v) => SQLITE3_INTEGER, is_float($v) => SQLITE3_FLOAT, $v === null => SQLITE3_NULL, default => SQLITE3_TEXT });
            }
            $g = $f['geometry'] ?? null; $st->bindValue(count($keys) + 2, is_array($g) ? json_encode($g) : null, is_array($g) ? SQLITE3_TEXT : SQLITE3_NULL);
            $st->execute(); $st->reset();
        }
        $db->exec('COMMIT'); $st->close();
    }
    $D = SQLITE3_DETERMINISTIC; $pt = static fn(?array $c): ?string => $c ? json_encode(['type' => 'Point', 'coordinates' => [(float) $c[0], (float) $c[1]]]) : null;
    foreach (['st_area' => [1, static fn($g) => cds_area(cds_geom($g))], 'st_length' => [1, static fn($g) => cds_length(cds_geom($g))], 'st_x' => [1, static fn($g) => cds_centre(cds_geom($g))[0] ?? null], 'st_y' => [1, static fn($g) => cds_centre(cds_geom($g))[1] ?? null],
        'st_type' => [1, static fn($g) => cds_geom($g)['type'] ?? null], 'st_centroid' => [1, static fn($g) => $pt(cds_centre(cds_geom($g)))], 'st_makepoint' => [2, static fn($x, $y) => is_numeric($x) && is_numeric($y) ? $pt([$x, $y]) : null],
        'st_distance' => [2, static function ($a, $b) { $a = cds_centre(cds_geom($a)); $b = cds_centre(cds_geom($b)); return $a && $b ? cds_dist($a, $b) : null; }],
        'st_contains' => [2, static fn($z, $g) => (int) cds_inside(cds_centre(cds_geom($g)), cds_geom($z))], 'st_within' => [2, static fn($g, $z) => (int) cds_inside(cds_centre(cds_geom($g)), cds_geom($z))],
        'annee' => [1, static fn($v) => preg_match('/(?<!\d)(\d{4})(?!\d)/', (string) $v, $m) ? (int) $m[1] : null],
        'sans_accent' => [1, static fn($v) => $v === null ? null : strtr(mb_strtolower((string) $v), ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ÿ' => 'y', 'œ' => 'oe', 'æ' => 'ae'])],
    ] as $name => [$n, $fn]) { $db->createFunction($name, static function (...$a) use ($fn) { try { return $fn(...$a); } catch (\TypeError) { return null; } }, $n, $D); } // une forme abîmée : pas de réponse pour elle, les autres lignes restent
    $db->exec('PRAGMA query_only=1'); $db->exec('PRAGMA trusted_schema=0');
    $db->setAuthorizer(static function (int $a, ?string $x = null, ?string $y = null): int {
        if ($a === SQLite3::SELECT || $a === SQLite3::RECURSIVE) { return SQLite3::OK; }
        if ($a === SQLite3::READ) { return preg_match('/^(pragma_|sqlite_|dbstat)/i', (string) $x) ? SQLite3::DENY : SQLite3::OK; }
        if ($a === SQLite3::FUNCTION) { return preg_match('/^(load_extension|readfile|writefile|edit|fts\w*_tokenizer|randomblob|zeroblob|sqlite_\w+)$/i', (string) $y) ? SQLite3::DENY : SQLite3::OK; }
        return SQLite3::DENY; // écrire, ATTACH, PRAGMA, tables virtuelles, transactions… : refusé
    });
    $st = $db->prepare($sql); if (!$st || !$st->readOnly()) { return ['error' => 'Seulement une question de lecture : elle commence par SELECT ou WITH.']; }
    $ghost = cds_ghost($db, $sql); if ($ghost !== '') { return ['error' => 'Il n’y a pas de colonne « {c} » dans ces calques.', 'vars' => ['c' => mb_substr($ghost, 0, 80)]]; }
    $r = $st->execute(); $cols = []; for ($i = 0; $i < $r->numColumns(); $i++) { $cols[] = $r->columnName($i); }
    $rows = []; $size = 0; $cut = false;
    while (($row = $r->fetchArray(SQLITE3_NUM)) !== false) {
        if (count($rows) >= $max) { $cut = true; break; }
        foreach ($row as &$v) { if (is_string($v)) { $size += strlen($v); if (!mb_check_encoding($v, 'UTF-8')) { $v = null; } } elseif (is_float($v) && !is_finite($v)) { $v = null; } } unset($v);
        if ($size > 20_000_000) { $cut = true; break; }
        $rows[] = $row;
    }
    return ['ok' => true, 'columns' => $cols, 'rows' => $rows, 'truncated' => $cut];
}

/** un nom entre guillemets qui n'existe pas : SQLite le prend pour un texte, sans le dire, et la réponse est fausse. → ce nom, ou '' */
function cds_ghost(SQLite3 $db, string $sql): string
{
    if (!preg_match_all('/\'((?:[^\']|\'\')*)\'|"((?:[^"]|"")*)"|--[^\n]*|\/\*.*?\*\//s', $sql, $m, PREG_SET_ORDER)) { return ''; }
    $ids = $texts = []; foreach ($m as $x) { if (isset($x[2])) { $ids[str_replace('""', '"', $x[2])] = 1; } elseif ($x[0][0] === "'") { $texts[str_replace("''", "'", $x[1])] = 1; } }
    $ids = array_diff_key($ids, $texts); if (!$ids) { return ''; }
    $r = $db->query('EXPLAIN ' . $sql); $found = '';
    while ($found === '' && ($row = $r->fetchArray(SQLITE3_ASSOC)) !== false) { if (($row['opcode'] ?? '') === 'String8' && isset($ids[(string) $row['p4']])) { $found = (string) $row['p4']; } }
    $r->finalize(); return $found;
}

/** le message de SQLite, dit simplement : {error, vars} */
function cds_why(string $m): array
{
    $m = preg_replace('/^Unable to (?:prepare|execute) statement: (?:\d+, )?/', '', $m) ?? $m;
    if (preg_match('/not authorized|prohibited|readonly/i', $m)) { return ['error' => 'Refusé : cette question ne peut que lire les calques de la carte.']; }
    if (preg_match('/out of memory|heap/i', $m)) { return ['error' => 'La question demande trop de mémoire.']; }
    foreach ([
        '/no such table: (.+)$/s' => 'Il n’y a pas de calque « {c} » : les noms à écrire sont dans « Tableaux, colonnes et fonctions ».',
        '/no such column: (.+)$/s' => 'Il n’y a pas de colonne « {c} » dans ces calques.',
        '/no such function: (.+)$/s' => 'La fonction « {c} » n’existe pas ici.',
        '/ambiguous column name: (.+)$/s' => 'La colonne « {c} » est dans plusieurs calques : écris le nom du calque devant (calque.colonne).',
        '/wrong number of arguments to function (.+?)\(\)/s' => 'La fonction « {c} » n’a pas reçu le bon nombre de valeurs.',
        '/misuse of (?:aggregate|window)(?: function)?:? (.+?)\(\)/s' => 'La fonction « {c} » fait un total : elle va après SELECT ou HAVING, pas après WHERE.',
        '/near "(.*)": syntax error/s' => 'Faute dans la question, près de « {c} ».',
        '/unrecognized token: "(.*)"/s' => 'Un signe n’est pas compris : {c} (un guillemet oublié ?).',
        '/^(incomplete input)$/' => 'La question n’est pas finie.',
        '/do not have the same (number) of result columns/' => 'Les deux côtés de UNION doivent avoir le même nombre de colonnes.',
        '/^(no tables specified)$/' => 'Il manque le calque à lire : ajoute FROM et son nom.',
    ] as $re => $phrase) { if (preg_match($re, $m, $x)) { return ['error' => $phrase, 'vars' => ['c' => mb_substr($x[1], 0, 80)]]; } }
    return ['error' => 'Cette question ne marche pas : {c}', 'vars' => ['c' => mb_substr($m, 0, 300)]];
}

if (defined('CDS_LIB')) { return; } // chargé par un essai : les fonctions seulement
try {
    $in = json_decode((string) stream_get_contents(STDIN), true, 32);
    $out = is_array($in) ? cds_sql($in) : ['error' => 'Demande illisible.'];
} catch (Throwable $e) { $out = cds_why($e->getMessage()); }
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION);
