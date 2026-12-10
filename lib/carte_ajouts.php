<?php
declare(strict_types=1);
/* LCNDA — 🗺 Carte : les ajouts de la maquette « Carte : 14 ajouts » (écran : assets/js/heritage-carte-ajouts.js).
 * Petites demandes EN LECTURE SEULE, appelées par cartes_perso&op=map_… (lib/carte_plus.php → carte_ajouts_op) :
 *  map_quality : 🎯 Qualité des lieux — par lieu : événements, événements sourcés, événements à l'adresse précise ;
 *                les lieux utilisés sans position, et ceux placés seulement au pays ;
 *  map_allowed : 📤 en consultation (kiosque, appareil invité) : parmi des fiches, celles qu'un export peut nommer
 *                (ni vivante, ni confidentielle : cartes_outils_hidden) ; hors consultation : toutes ;
 *  map_dna     : 🧬 Origines des correspondances ADN — leurs lieux (notés dans la correspondance, ou la naissance de la fiche
 *                reliée), placés d'après les lieux de la base ; jamais en consultation (des personnes vivantes) ;
 *  map_meteo   : ☁️ calque « Météo » — les stations des fichiers météo installés (lib/meteo.php) dans un cadre, une année ;
 *  map_ad      : 🚗 Voyage généalogique — les Archives départementales (nom, site) pour les liens ↗ des étapes.
 * Rien n'est écrit dans la base ; rien n'est demandé à Internet. */

function carte_ajouts_op(PDO $pdo, string $op): array
{
    return match ($op) {
        'map_quality' => carte_ajouts_quality($pdo),
        'map_allowed' => carte_ajouts_allowed($pdo, (string) ($_GET['ids'] ?? '')),
        'map_dna' => carte_ajouts_dna($pdo),
        'map_meteo' => carte_ajouts_meteo((string) ($_GET['bbox'] ?? ''), safe_int($_GET['y0'] ?? 0), safe_int($_GET['y1'] ?? 0)),
        'map_ad' => carte_ajouts_ad(),
        default => throw new RuntimeException('Demande de carte inconnue.'),
    };
}

function carte_ajouts_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/** 🎯 la qualité des lieux : {places: {id: [événements, sourcés, précis]}, unplaced: [{id, name, n}], vague: [{id, name, n}]} */
function carte_ajouts_quality(PDO $pdo): array
{
    if (!function_exists('mcp_has_table')) { require_once __DIR__ . '/cartes_perso.php'; }
    $hasSl = mcp_has_table($pdo, 'source_links');
    $src = $hasSl ? "EXISTS (SELECT 1 FROM source_links sl WHERE sl.entity_type='event' AND sl.entity_id=e.id)" : '0';
    $prec = mcp_has_col($pdo, 'events', 'precise_lat') ? "(e.precise_lat IS NOT NULL AND e.precise_lon IS NOT NULL AND NOT (e.precise_lat=0 AND e.precise_lon=0))" : '0';
    $addr = mcp_has_col($pdo, 'events', 'address') ? " OR trim(COALESCE(e.address,''))<>''" : '';
    $places = [];
    foreach ($pdo->query("SELECT e.place_id AS id, count(*) AS n, sum(CASE WHEN $src THEN 1 ELSE 0 END) AS s, sum(CASE WHEN $prec$addr THEN 1 ELSE 0 END) AS p
        FROM events e WHERE e.place_id IS NOT NULL GROUP BY e.place_id") as $r) {
        $places[(string) $r['id']] = [(int) $r['n'], (int) $r['s'], (int) $r['p']];
    }
    $unplaced = $pdo->query("SELECT pl.id, pl.name, pl.county, pl.country, count(e.id) AS n FROM places pl JOIN events e ON e.place_id=pl.id
        WHERE pl.latitude IS NULL OR pl.longitude IS NULL OR (pl.latitude=0 AND pl.longitude=0)
        GROUP BY pl.id ORDER BY n DESC, pl.name LIMIT 300")->fetchAll();
    // placés seulement au pays : pas de département ni de région, ou le nom du lieu est celui du pays
    $vague = $pdo->query("SELECT pl.id, pl.name, pl.county, pl.country, count(e.id) AS n FROM places pl JOIN events e ON e.place_id=pl.id
        WHERE pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL AND NOT (pl.latitude=0 AND pl.longitude=0)
          AND (lower(trim(COALESCE(pl.name,'')))=lower(trim(COALESCE(pl.country,''))) OR (trim(COALESCE(pl.county,''))='' AND trim(COALESCE(pl.state,''))='' AND trim(COALESCE(pl.subdivision,''))='' AND trim(COALESCE(pl.country,''))<>'' AND lower(trim(pl.name)) IN (SELECT lower(trim(country)) FROM places WHERE country IS NOT NULL)))
        GROUP BY pl.id ORDER BY n DESC LIMIT 300")->fetchAll();
    $row = static fn(array $r): array => ['id' => (int) $r['id'], 'name' => trim((string) ($r['name'] ?? '')), 'county' => (string) ($r['county'] ?? ''), 'country' => (string) ($r['country'] ?? ''), 'n' => (int) $r['n']];
    $nUnplaced = (int) $pdo->query("SELECT count(*) FROM places pl WHERE EXISTS (SELECT 1 FROM events e WHERE e.place_id=pl.id)
        AND (pl.latitude IS NULL OR pl.longitude IS NULL OR (pl.latitude=0 AND pl.longitude=0))")->fetchColumn();
    return ['places' => (object) $places, 'unplaced' => array_map($row, $unplaced), 'unplaced_total' => $nUnplaced, 'vague' => array_map($row, $vague), 'sources' => $hasSl];
}

/** 📤 en consultation : parmi ces fiches, celles qu'un export peut nommer ; hors consultation : {all: true} */
function carte_ajouts_allowed(PDO $pdo, string $ids): array
{
    if (!carte_ajouts_kiosk()) { return ['all' => true, 'ids' => []]; }
    if (!function_exists('cartes_outils_hidden')) { require_once __DIR__ . '/cartes_outils.php'; }
    $hidden = cartes_outils_hidden($pdo);
    $list = array_values(array_unique(array_filter(array_map('intval', explode(',', substr($ids, 0, 200000))), static fn($i) => $i > 0)));
    return ['all' => false, 'ids' => array_values(array_filter($list, static fn($i) => !isset($hidden[$i])))];
}

/** 🧬 les lieux des correspondances ADN : {points: [{lat, lon, place, matches: [{name, cm, side}]}], total, placed, unplaced: [lieux non trouvés]} */
function carte_ajouts_dna(PDO $pdo): array
{
    if (carte_ajouts_kiosk()) { throw new RuntimeException('Mode consultation : les correspondances ADN (des personnes vivantes) ne sont pas montrées.'); }
    if (!function_exists('mcp_has_table')) { require_once __DIR__ . '/cartes_perso.php'; }
    if (!mcp_has_table($pdo, 'dna_matches')) { return ['points' => [], 'total' => 0, 'placed' => 0, 'unplaced' => []]; }
    $matches = $pdo->query('SELECT id, name, person_id, shared_cm, side, data_json FROM dna_matches ORDER BY shared_cm DESC LIMIT 5000')->fetchAll();
    $fold = static fn(string $s): string => trim(mb_strtolower((string) preg_replace('/\s+/u', ' ', $s)));
    // les lieux de la base, par nom (le premier mot avant la virgule) : le plus utilisé d'abord
    $byName = [];
    foreach ($pdo->query("SELECT pl.id, pl.name, pl.latitude, pl.longitude, (SELECT count(*) FROM events e WHERE e.place_id=pl.id) AS n FROM places pl
        WHERE pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL AND NOT (pl.latitude=0 AND pl.longitude=0) AND trim(COALESCE(pl.name,''))<>'' ORDER BY n DESC") as $p) {
        $k = $fold(explode(',', (string) $p['name'])[0]);
        if ($k !== '' && !isset($byName[$k])) { $byName[$k] = $p; }
    }
    $birth = $pdo->prepare("SELECT pl.name, pl.latitude, pl.longitude FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
        WHERE e.person_id=? AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL ORDER BY CASE t.gedcom_tag WHEN 'BIRT' THEN 0 ELSE 1 END LIMIT 1");
    $pts = []; $placed = 0; $missing = [];
    foreach ($matches as $m) {
        $d = json_decode((string) ($m['data_json'] ?? '{}'), true); $d = is_array($d) ? $d : [];
        $names = preg_split('/[;\n|]+/u', (string) ($d['places'] ?? '')) ?: [];
        $found = [];
        foreach ($names as $raw) {
            $raw = trim((string) $raw); if ($raw === '') { continue; }
            foreach (array_map('trim', explode(',', $raw)) as $part) {
                $p = $byName[$fold($part)] ?? null;
                if ($p) { $found[(string) $p['id']] = $p; break; }
            }
            if (!$found && count($missing) < 60) { $missing[$raw] = true; }
        }
        if (!$found && (int) $m['person_id'] > 0) { $birth->execute([(int) $m['person_id']]); if ($b = $birth->fetch()) { $found['b' . $m['id']] = $b; } }
        if ($found) { $placed++; }
        foreach ($found as $p) {
            $k = round((float) $p['latitude'], 4) . ',' . round((float) $p['longitude'], 4);
            $pts[$k] ??= ['lat' => (float) $p['latitude'], 'lon' => (float) $p['longitude'], 'place' => explode(',', (string) $p['name'])[0], 'matches' => []];
            if (count($pts[$k]['matches']) < 40) { $pts[$k]['matches'][] = ['name' => (string) $m['name'], 'cm' => round((float) $m['shared_cm'], 1), 'side' => (string) $m['side']]; }
            $pts[$k]['n'] = ($pts[$k]['n'] ?? 0) + 1;
        }
    }
    return ['points' => array_values($pts), 'total' => count($matches), 'placed' => $placed, 'unplaced' => array_keys($missing)];
}

/** ☁️ les stations météo installées dans un cadre (« ouest,sud,est,nord »), ouvertes entre y0 et y1 */
function carte_ajouts_meteo(string $bbox, int $y0, int $y1): array
{
    if (!function_exists('meteo_files')) { require_once __DIR__ . '/meteo.php'; }
    $files = meteo_files();
    if (!$files) { return ['installed' => false, 'stations' => []]; }
    $b = array_map('floatval', explode(',', $bbox));
    if (count($b) !== 4 || $b[2] - $b[0] > 40 || $b[3] - $b[1] > 30) { return ['installed' => true, 'stations' => [], 'wide' => true]; }
    $out = [];
    foreach ($files as $f) {
        $db = meteo_pdo($f['path']); if (!$db) { continue; }
        $sql = 'SELECT * FROM stations WHERE lat BETWEEN ? AND ? AND lon BETWEEN ? AND ?' . ($y0 && $y1 ? ' AND (debut IS NULL OR debut<=?) AND (fin IS NULL OR fin>=?)' : '') . ' LIMIT 400';
        $s = $db->prepare($sql);
        $s->execute($y0 && $y1 ? [$b[1], $b[3], $b[0], $b[2], $y1, $y0] : [$b[1], $b[3], $b[0], $b[2]]);
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $st) {
            $k = ($st['source'] ?? '') . '|' . ($st['code'] ?? '');
            if (isset($out[$k])) { continue; }
            $out[$k] = ['name' => meteo_short_name((string) ($st['nom'] ?? $st['name'] ?? $st['code'] ?? '')), 'lat' => (float) $st['lat'], 'lon' => (float) $st['lon'],
                'from' => isset($st['debut']) ? (int) $st['debut'] : null, 'to' => isset($st['fin']) ? (int) $st['fin'] : null, 'source' => (string) ($st['source'] ?? '')];
            if (count($out) >= 400) { break 2; }
        }
    }
    return ['installed' => true, 'stations' => array_values($out)];
}

/** 🏛 les Archives départementales (code, département, nom, site de recherche) */
function carte_ajouts_ad(): array
{
    $out = [];
    if (function_exists('departmental_archives_seed')) {
        foreach (departmental_archives_seed() as $r) {
            $url = (string) ($r['search_url'] ?? '');
            $out[] = ['code' => (string) $r['code'], 'department' => (string) $r['department'], 'name' => (string) $r['service'], 'url' => preg_match('#^https?://#i', $url) ? $url : ''];
        }
    }
    return ['archives' => $out];
}
