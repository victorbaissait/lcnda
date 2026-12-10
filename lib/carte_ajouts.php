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
 *  map_ad      : 🚗 Voyage généalogique — les Archives départementales (nom, site) pour les liens ↗ des étapes ;
 *  map_people  : les affichages par personne de la colonne « Affichage » (heritage-carte-affichages.js) — par fiche : sexe,
 *                Sosa, génération, côté et quartier (les 4 grands-parents), naissance / mariage / décès (année, position) ;
 *                les événements sourcés et ceux en hypothèse ; le lieu d'origine proposé (anneaux de distance).
 * Rien n'est écrit dans la base ; rien n'est demandé à Internet. */

function carte_ajouts_op(PDO $pdo, string $op): array
{
    return match ($op) {
        'map_quality' => carte_ajouts_quality($pdo),
        'map_allowed' => carte_ajouts_allowed($pdo, (string) ($_GET['ids'] ?? '')),
        'map_dna' => carte_ajouts_dna($pdo),
        'map_meteo' => carte_ajouts_meteo((string) ($_GET['bbox'] ?? ''), safe_int($_GET['y0'] ?? 0), safe_int($_GET['y1'] ?? 0)),
        'map_ad' => carte_ajouts_ad(),
        'map_people' => carte_ajouts_people($pdo, (string) ($_GET['loc'] ?? 'city')),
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

/** 🗺 « Affichage » : ce qu'il faut savoir de chaque fiche pour les affichages par personne (lecture seule).
 *  people : {id: [sexe (1 homme, 2 femme, 0), Sosa (0 = pas un ancêtre direct), génération (1 = la personne de départ,
 *            2 = ses parents, 0 ses enfants… ; null = sans lien), côté (1 père, 2 mère, 3 les deux, 0 sans lien), quartier (1 à 4 : les
 *            4 grands-parents ; 0), nom, naissance [année, lat, lon, id de l'événement] | null, mariage […] | null, décès […] | null]}
 *  src / hyp : les événements sourcés, ceux en hypothèse (« doute », « estimé », ou une hypothèse ouverte) ;
 *  origin : le lieu de naissance le plus fréquent des ancêtres (sinon de tous) — le centre proposé des anneaux. */
function carte_ajouts_people(PDO $pdo, string $loc): array
{
    if (!function_exists('mcp_sosa')) { require_once __DIR__ . '/cartes_perso.php'; }
    $kiosk = carte_ajouts_kiosk();
    $priv = $kiosk && mcp_has_col($pdo, 'events', 'is_private') ? ' AND COALESCE(e.is_private,0)=0' : '';
    $prec = $loc === 'precise' && mcp_has_col($pdo, 'events', 'precise_lat');
    $lat = $prec ? 'COALESCE(e.precise_lat, pl.latitude)' : 'pl.latitude';
    $lon = $prec ? 'COALESCE(e.precise_lon, pl.longitude)' : 'pl.longitude';
    $root = (int) $pdo->query('SELECT id FROM persons WHERE is_start=1 LIMIT 1')->fetchColumn();
    $sosa = $root ? mcp_sosa($pdo, 40) : [];
    $people = [];
    foreach ($pdo->query("SELECT id, gender, last_name FROM persons") as $r) {
        $g = (string) $r['gender'];
        $people[(int) $r['id']] = [$g === 'male' ? 1 : ($g === 'female' ? 2 : 0), 0, 0, 0, 0, trim((string) ($r['last_name'] ?? '')), null, null, null];
    }
    // ° naissance (ou baptême), † décès (ou inhumation) : le premier qui a une position, dans cet ordre
    $pick = static function (array $tags) use ($pdo, $lat, $lon, $priv): array {
        $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags));
        $order = 'CASE t.gedcom_tag ' . implode(' ', array_map(static fn($i, $t) => 'WHEN ' . $pdo->quote($t) . " THEN $i", array_keys($tags), $tags)) . ' END';
        $out = [];
        foreach ($pdo->query("SELECT e.id AS eid, e.person_id AS pid, e.year, $lat AS lat, $lon AS lon FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ($in)$priv ORDER BY e.person_id, $order, e.id") as $r) {
            $pid = (int) $r['pid'];
            $ok = mcp_ok_coord($r['lat'], $r['lon']);
            if (isset($out[$pid]) && ($out[$pid][1] !== null || !$ok)) { continue; }
            $out[$pid] = [$r['year'] !== null ? (int) $r['year'] : null, $ok ? round((float) $r['lat'], 5) : null, $ok ? round((float) $r['lon'], 5) : null, (int) $r['eid']];
        }
        return $out;
    };
    foreach ($pick(['BIRT', 'CHR', 'BAPM']) as $pid => $v) { if (isset($people[$pid])) { $people[$pid][6] = $v; } }
    foreach ($pick(['DEAT', 'BURI', 'CREM']) as $pid => $v) { if (isset($people[$pid])) { $people[$pid][8] = $v; } }
    // ⚭ le premier mariage placé (événement du couple)
    foreach ($pdo->query("SELECT e.id AS eid, e.person_id AS p, f.partner1_id AS a, f.partner2_id AS b, e.year, $lat AS lat, $lon AS lon FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE t.gedcom_tag='MARR'$priv ORDER BY COALESCE(e.year, 99999), e.id") as $r) {
        if (!mcp_ok_coord($r['lat'], $r['lon'])) { continue; }
        foreach ([(int) $r['p'], (int) $r['a'], (int) $r['b']] as $pid) {
            if ($pid && isset($people[$pid]) && $people[$pid][7] === null) { $people[$pid][7] = [$r['year'] !== null ? (int) $r['year'] : null, round((float) $r['lat'], 5), round((float) $r['lon'], 5), (int) $r['eid']]; }
        }
    }
    // 🪜 génération et côté : Sosa pour les ancêtres ; les autres, par les liens (parents +1, enfants −1, conjoints =)
    $parents = []; $children = []; $spouses = [];
    foreach ($pdo->query('SELECT fc.child_id AS c, f.partner1_id AS a, f.partner2_id AS b FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
        $c = (int) $r['c'];
        foreach ([(int) $r['a'], (int) $r['b']] as $p) { if ($p && $c) { $parents[$c][] = $p; $children[$p][] = $c; } }
    }
    foreach ($pdo->query('SELECT partner1_id AS a, partner2_id AS b FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $r) {
        $a = (int) $r['a']; $b = (int) $r['b']; $spouses[$a][] = $b; $spouses[$b][] = $a;
    }
    $gen = []; $side = []; $quarter = [];
    if ($root && isset($people[$root])) {
        $gen[$root] = 1; $queue = [$root];
        for ($i = 0; $i < count($queue); $i++) {
            $p = $queue[$i]; $g = $gen[$p];
            foreach ([[$parents[$p] ?? [], 1], [$children[$p] ?? [], -1], [$spouses[$p] ?? [], 0]] as [$list, $d]) {
                foreach ($list as $q) { if (!isset($gen[$q])) { $gen[$q] = $g + $d; $queue[] = $q; } }
            }
        }
        foreach ($sosa as $pid => $n) {
            $g = (int) floor(log((float) $n, 2)) + 1;
            $gen[$pid] = $g;
            if ($n >= 2) { $side[$pid] = ($n >> ($g - 2)) === 2 ? 1 : 2; }
            if ($n >= 4) { $quarter[$pid] = ($n >> ($g - 3)) - 3; }
        }
        // toi, tes descendants, tes frères et sœurs : les deux côtés
        $both = [$root]; $seen = [$root => true];
        foreach ([2, 3] as $n) { $par = array_search($n, $sosa, true); if ($par !== false) { foreach ($children[$par] ?? [] as $c) { if (!isset($seen[$c])) { $seen[$c] = true; $both[] = $c; } } } }
        for ($i = 0; $i < count($both); $i++) { $side[$both[$i]] = 3; foreach ($children[$both[$i]] ?? [] as $c) { if (!isset($seen[$c])) { $seen[$c] = true; $both[] = $c; } } }
        // les collatéraux et leurs conjoints : le côté (et le quartier) de l'ancêtre le plus proche dont ils descendent
        $anc = $sosa; unset($anc[$root]); asort($anc);
        foreach ($anc as $a => $n) {
            if (!isset($side[$a])) { continue; }
            $queue = $children[$a] ?? [];
            for ($i = 0; $i < count($queue); $i++) {
                $c = $queue[$i];
                if (isset($sosa[$c]) || isset($side[$c])) { continue; }
                $side[$c] = $side[$a]; if (isset($quarter[$a])) { $quarter[$c] = $quarter[$a]; }
                foreach ($spouses[$c] ?? [] as $s) { if (!isset($sosa[$s]) && !isset($side[$s])) { $side[$s] = $side[$a]; if (isset($quarter[$a])) { $quarter[$s] = $quarter[$a]; } } }
                foreach ($children[$c] ?? [] as $cc) { $queue[] = $cc; }
            }
        }
    }
    foreach ($people as $pid => &$row) {
        $row[1] = (int) ($sosa[$pid] ?? 0); $row[2] = isset($gen[$pid]) ? (int) $gen[$pid] : null; $row[3] = (int) ($side[$pid] ?? 0); $row[4] = (int) ($quarter[$pid] ?? 0);
    }
    unset($row);
    // ✓ sourcé, ? hypothèse
    $src = mcp_has_table($pdo, 'source_links') ? array_map('intval', $pdo->query("SELECT DISTINCT entity_id FROM source_links WHERE entity_type='event'")->fetchAll(PDO::FETCH_COLUMN)) : [];
    $hypSql = mcp_has_col($pdo, 'events', 'fact_confidence') ? "SELECT id FROM events WHERE fact_confidence IN ('doubt','estimated')" : '';
    if (mcp_has_table($pdo, 'hypotheses') && mcp_has_col($pdo, 'hypotheses', 'event_id')) { $hypSql .= ($hypSql ? ' UNION ' : '') . "SELECT event_id FROM hypotheses WHERE event_id IS NOT NULL AND status='open'"; }
    $hyp = $hypSql ? array_map('intval', $pdo->query($hypSql)->fetchAll(PDO::FETCH_COLUMN)) : [];
    // 🎯 le lieu d'origine proposé : la naissance la plus fréquente des ancêtres (sinon de tout le monde)
    $origin = null;
    foreach ([$sosa ? array_keys($sosa) : [], []] as $ids) {
        $where = $ids ? ' AND e.person_id IN (' . implode(',', array_map('intval', array_slice($ids, 0, 5000))) . ')' : '';
        $r = $pdo->query("SELECT pl.id, pl.name, pl.latitude AS lat, pl.longitude AS lon, count(*) AS n FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN places pl ON pl.id=e.place_id
            WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL AND NOT (pl.latitude=0 AND pl.longitude=0)$priv$where
            GROUP BY pl.id ORDER BY n DESC, pl.id LIMIT 1")->fetch();
        if ($r) { $origin = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => (float) $r['lat'], 'lon' => (float) $r['lon']]; break; }
        if (!$sosa) { break; }
    }
    return ['people' => (object) $people, 'root' => $root, 'src' => $src, 'hyp' => $hyp, 'origin' => $origin];
}
