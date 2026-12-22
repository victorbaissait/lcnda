<?php
/* LCNDA — 🗺 « Sur la carte » de la Battue (assets/js/heritage-battue-carte.js ; maquette validée docs/design/battue-ajouts.html).
 * GET api.php?action=battue_carte&id=N → ce qu'il faut à la carte en plus de battue_detail :
 *   · dates   : quand chaque commune a changé d'état (battue_commune_statuses.updated_at) et quand chaque annotation a été créée
 *               (battue_search_items.created_at) → 🎞 l'avancement qui se rejoue ;
 *   · family  : 🔥 combien d'événements de la famille dans chaque commune de la battue (le lieu par son code INSEE, sinon par
 *               ses coordonnées dans le contour) ;
 *   · spouses : 🔥 la distance entre les lieux de naissance des deux conjoints de chaque couple de la base (quantiles et courbe
 *               « part des couples à moins de k km ») ;
 *   · others  : 🧭 les autres battues ouvertes (pas terminées) et leurs communes commencées, faites ou annotées ; les contours
 *               de celles qui sont hors de la battue mais dans son cadre (300 au plus).
 * Lecture seule : rien n'est écrit en base (db_table_exists pour les tables facultatives).
 * Vie privée : on ne donne que des nombres, jamais un nom de personne ; les fiches confidentielles ne comptent jamais ;
 *   invités (appareils du réseau) et mode consultation : les personnes vivantes ne comptent pas non plus.
 * Essai : tests/test-battue-carte.js */
declare(strict_types=1);

function bcarte_readonly(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && (bool) lan_device());
}

/** les fiches qui ne comptent pas : confidentielles toujours ; vivantes aussi pour les invités et la consultation */
function bcarte_hidden(PDO $pdo, bool $ro): array
{
    $h = [];
    $sql = $ro ? "SELECT id FROM persons WHERE COALESCE(is_private,0)=1 OR living_status='living'" : 'SELECT id FROM persons WHERE COALESCE(is_private,0)=1';
    foreach ($pdo->query($sql) as $r) { $h[(int) $r['id']] = true; }
    return $h;
}

/** km entre deux points (lat, lon en degrés) */
function bcarte_km(float $la1, float $lo1, float $la2, float $lo2): float
{
    $r = M_PI / 180; $a = sin(($la2 - $la1) * $r / 2) ** 2 + cos($la1 * $r) * cos($la2 * $r) * sin(($lo2 - $lo1) * $r / 2) ** 2;
    return 6371.0088 * 2 * atan2(sqrt($a), sqrt(max(0.0, 1 - $a)));
}

/** le point (lon, lat) est-il dans la géométrie GeoJSON (Polygon / MultiPolygon, anneau extérieur et trous) ? */
function bcarte_in_geometry(?array $g, float $lon, float $lat): bool
{
    if (!$g) { return false; }
    $polys = ($g['type'] ?? '') === 'Polygon' ? [$g['coordinates'] ?? []] : (($g['type'] ?? '') === 'MultiPolygon' ? ($g['coordinates'] ?? []) : []);
    foreach ($polys as $poly) {
        $in = false;
        foreach ((array) $poly as $k => $ring) {
            $c = false; $n = is_array($ring) ? count($ring) : 0;
            for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
                $xi = (float) ($ring[$i][0] ?? 0); $yi = (float) ($ring[$i][1] ?? 0); $xj = (float) ($ring[$j][0] ?? 0); $yj = (float) ($ring[$j][1] ?? 0);
                if ((($yi > $lat) !== ($yj > $lat)) && ($lon < ($xj - $xi) * ($lat - $yi) / (($yj - $yi) ?: 1e-12) + $xi)) { $c = !$c; }
            }
            if ($k === 0) { $in = $c; if (!$in) { break; } } elseif ($c) { $in = false; break; }
        }
        if ($in) { return true; }
    }
    return false;
}

/** la valeur au rang q (0..1) d'une liste triée */
function bcarte_quantile(array $sorted, float $q): ?float
{
    $n = count($sorted); if (!$n) { return null; }
    $p = ($n - 1) * $q; $i = (int) floor($p); $f = $p - $i;
    return round($sorted[$i] + (($sorted[min($n - 1, $i + 1)] ?? $sorted[$i]) - $sorted[$i]) * $f, 1);
}

/** 🔥 les distances entre les lieux de naissance des deux conjoints (couples visibles, lieux avec coordonnées) */
function bcarte_spouses(PDO $pdo, array $hidden): array
{
    $birth = [];
    $st = $pdo->query("SELECT e.person_id, p.latitude, p.longitude, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places p ON p.id=e.place_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END, e.id");
    foreach ($st as $r) {
        $id = (int) $r['person_id']; if (isset($birth[$id]) || isset($hidden[$id])) { continue; }
        $la = (float) $r['latitude']; $lo = (float) $r['longitude'];
        if (abs($la) > 90 || abs($lo) > 180 || ($la == 0.0 && $lo == 0.0)) { continue; }
        $birth[$id] = [$la, $lo];
    }
    $st->closeCursor();
    $d = [];
    foreach ($pdo->query('SELECT partner1_id, partner2_id FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) {
        $a = $birth[(int) $r['partner1_id']] ?? null; $b = $birth[(int) $r['partner2_id']] ?? null;
        if ($a && $b) { $d[] = bcarte_km($a[0], $a[1], $b[0], $b[1]); }
    }
    sort($d);
    $n = count($d);
    // la courbe : la part des couples dont les conjoints sont nés à moins de k km (k = 0 à 100)
    $cdf = []; $j = 0;
    for ($k = 0; $k <= 100; $k++) { while ($j < $n && $d[$j] <= $k) { $j++; } $cdf[] = $n ? round($j / $n, 3) : 0; }
    return ['n' => $n, 'p50' => bcarte_quantile($d, .5), 'p80' => bcarte_quantile($d, .8), 'p90' => bcarte_quantile($d, .9), 'cdf' => $cdf];
}

function bcarte_get(PDO $pdo, int $id): array
{
    if (!db_table_exists($pdo, 'battues')) { return ['error' => 'Battue introuvable']; }
    $s = $pdo->prepare('SELECT id, start_insee_code, max_level FROM battues WHERE id=?'); $s->execute([$id]);
    $b = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$b) { return ['error' => 'Battue introuvable']; }
    $ro = bcarte_readonly();
    $hidden = bcarte_hidden($pdo, $ro);
    $levels = function_exists('battue_level_map') ? battue_level_map($pdo, (string) $b['start_insee_code'], max(0, min(10, (int) $b['max_level']))) : [(string) $b['start_insee_code'] => 0];
    $codes = array_map('strval', array_keys($levels));
    $geo = []; $box = [INF, INF, -INF, -INF];
    if ($codes) {
        $marks = implode(',', array_fill(0, count($codes), '?'));
        $c = $pdo->prepare("SELECT insee_code, geometry_json, min_lon, min_lat, max_lon, max_lat FROM commune_contours WHERE insee_code IN ($marks)"); $c->execute($codes);
        foreach ($c->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $geo[(string) $r['insee_code']] = ['g' => json_decode((string) $r['geometry_json'], true), 'b' => [(float) $r['min_lon'], (float) $r['min_lat'], (float) $r['max_lon'], (float) $r['max_lat']]];
            $box = [min($box[0], (float) $r['min_lon']), min($box[1], (float) $r['min_lat']), max($box[2], (float) $r['max_lon']), max($box[3], (float) $r['max_lat'])];
        }
    }
    $hasBox = is_finite($box[0]);
    if ($hasBox) { // le cadre de la carte (même marge que battueBounds() d'app-enquetes.js)
        $pl = max(($box[2] - $box[0]) * .08, .02); $pt = max(($box[3] - $box[1]) * .08, .02);
        $box = [$box[0] - $pl, $box[1] - $pt, $box[2] + $pl, $box[3] + $pt];
    }

    /* 🎞 les dates */
    $st = $pdo->prepare('SELECT insee_code, status, updated_at FROM battue_commune_statuses WHERE battue_id=? ORDER BY updated_at'); $st->execute([$id]);
    $statuses = array_map(static fn($r) => [(string) $r['insee_code'], (string) $r['status'], (string) $r['updated_at']], $st->fetchAll(PDO::FETCH_ASSOC));
    $st = $pdo->prepare('SELECT insee_code, status, created_at, updated_at FROM battue_search_items WHERE battue_id=? ORDER BY created_at, id'); $st->execute([$id]);
    $items = array_map(static fn($r) => [(string) $r['insee_code'], (string) $r['status'], (string) $r['created_at'], (string) $r['updated_at']], $st->fetchAll(PDO::FETCH_ASSOC));

    /* 🔥 les événements de la famille dans chaque commune */
    $family = [];
    if ($geo && $hasBox) {
        $placeInsee = [];
        $hasAdmin4 = (bool) array_filter($pdo->query('PRAGMA table_info(places)')->fetchAll(PDO::FETCH_ASSOC), static fn($c) => $c['name'] === 'admin4_code');
        $q = $pdo->prepare('SELECT id, latitude, longitude' . ($hasAdmin4 ? ', admin4_code' : ", '' AS admin4_code") . ' FROM places WHERE (latitude BETWEEN ? AND ? AND longitude BETWEEN ? AND ?)' . ($hasAdmin4 ? ' OR admin4_code IN (' . implode(',', array_fill(0, count($codes), '?')) . ')' : ''));
        $q->execute(array_merge([$box[1], $box[3], $box[0], $box[2]], $hasAdmin4 ? $codes : []));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $p) {
            $code = (string) ($p['admin4_code'] ?? '');
            if ($code !== '' && isset($geo[$code])) { $placeInsee[(int) $p['id']] = $code; continue; }
            if ($p['latitude'] === null || $p['longitude'] === null) { continue; }
            $la = (float) $p['latitude']; $lo = (float) $p['longitude'];
            foreach ($geo as $ic => $G) {
                if ($lo < $G['b'][0] || $lo > $G['b'][2] || $la < $G['b'][1] || $la > $G['b'][3]) { continue; }
                if (bcarte_in_geometry($G['g'], $lo, $la)) { $placeInsee[(int) $p['id']] = $ic; break; }
            }
        }
        if ($placeInsee) {
            $partners = [];
            foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $partners[(int) $r['id']] = array_values(array_filter([(int) $r['partner1_id'], (int) $r['partner2_id']])); }
            $marks = implode(',', array_fill(0, count($placeInsee), '?'));
            $e = $pdo->prepare("SELECT place_id, scope, person_id, family_id FROM events WHERE place_id IN ($marks)"); $e->execute(array_keys($placeInsee));
            foreach ($e->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $who = $r['scope'] === 'family' ? ($partners[(int) $r['family_id']] ?? []) : ($r['person_id'] ? [(int) $r['person_id']] : []);
                if (!$who || !array_filter($who, static fn($p) => !isset($hidden[$p]))) { continue; }
                $ic = $placeInsee[(int) $r['place_id']]; $family[$ic] = ($family[$ic] ?? 0) + 1;
            }
        }
    }

    /* 🧭 les autres battues ouvertes */
    $others = []; $extra = [];
    $ob = $pdo->prepare("SELECT id, title FROM battues WHERE id<>? AND status<>'closed' ORDER BY updated_at DESC, id DESC LIMIT 30"); $ob->execute([$id]);
    $otherRows = $ob->fetchAll(PDO::FETCH_ASSOC);
    $stS = $pdo->prepare('SELECT insee_code, status FROM battue_commune_statuses WHERE battue_id=?');
    $stI = $pdo->prepare("SELECT insee_code, count(*) AS n, sum(CASE WHEN status<>'todo' THEN 1 ELSE 0 END) AS d FROM battue_search_items WHERE battue_id=? GROUP BY insee_code");
    $want = [];
    foreach ($otherRows as $o) {
        $com = [];
        $stS->execute([(int) $o['id']]); foreach ($stS->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['status'] !== 'not_started') { $com[(string) $r['insee_code']] = [(string) $r['status'], 0, 0]; } }
        $stI->execute([(int) $o['id']]); foreach ($stI->fetchAll(PDO::FETCH_ASSOC) as $r) { $k = (string) $r['insee_code']; $com[$k] = [$com[$k][0] ?? 'unfinished', (int) $r['n'], (int) $r['d']]; }
        if (!$com) { continue; }
        foreach (array_keys($com) as $k) { if (!isset($geo[$k])) { $want[$k] = true; } }
        $others[] = ['id' => (int) $o['id'], 'title' => mb_substr((string) $o['title'], 0, 120), 'communes' => $com];
    }
    if ($want && $hasBox) {
        $keys = array_slice(array_map('strval', array_keys($want)), 0, 2000);
        $marks = implode(',', array_fill(0, count($keys), '?'));
        $c = $pdo->prepare("SELECT insee_code, name, geometry_json FROM commune_contours WHERE insee_code IN ($marks) AND max_lon>=? AND min_lon<=? AND max_lat>=? AND min_lat<=? LIMIT 300");
        $c->execute(array_merge($keys, [$box[0], $box[2], $box[1], $box[3]]));
        foreach ($c->fetchAll(PDO::FETCH_ASSOC) as $r) { $extra[(string) $r['insee_code']] = ['name' => (string) $r['name'], 'geometry' => json_decode((string) $r['geometry_json'], true)]; }
    }

    return ['ok' => true, 'ro' => $ro, 'dates' => ['statuses' => $statuses, 'items' => $items], 'family' => $family, 'spouses' => bcarte_spouses($pdo, $hidden), 'others' => $others, 'extra' => $extra];
}
