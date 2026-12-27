<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🗺 Carte libre — les données venues d'ailleurs (écran : assets/js/heritage-carte-libre-sources.js ; moteur : heritage-carte-libre.js).
 *
 *  1. 🛣 Rues, eau, parcs et bois, limite de la commune — OpenStreetMap par l'API Overpass (https://overpass-api.de) :
 *     on n'envoie QUE le cadre (4 nombres : ouest, sud, est, nord) et, si on le connaît, le code INSEE de la commune (sa limite).
 *     Jamais un nom de personne. Gardé sur l'ordinateur (dossier « cache/carte-libre » des données de l'app) : la deuxième fois,
 *     et sans Internet, la réponse gardée revient. Données © les contributeurs d'OpenStreetMap, licence ODbL 1.0
 *     (https://www.openstreetmap.org/copyright).
 *  2. 🏠 Lieux de la famille à l'adresse — les événements et les recensements de la base qui ont une adresse (ou un point précis).
 *     La position : d'abord ce qui est déjà dans la base (point précis de l'événement ou du recensement, ou la même adresse
 *     placée ailleurs dans la base), puis ce qui a déjà été cherché (gardé), puis, seulement si on le demande, le service de
 *     géocodage de la Géoplateforme (Base Adresse Nationale, https://data.geopf.fr/geocodage/search — l'API « adresse.data.gouv.fr »
 *     y a été rattachée ; données BAN sous Licence Ouverte 2.0 / etalab-2.0, 50 appels par seconde au plus, sans clé :
 *     https://adresse.data.gouv.fr/outils/api-doc/adresse). Ce qui part : le numéro, la rue et la commune — rien d'autre
 *     (ni nom de personne, ni date) ; JAMAIS pour une personne vivante (ou peut-être vivante : née il y a moins de 100 ans
 *     sans décès connu), une fiche ou un événement confidentiel ; RIEN en mode consultation ni pour un invité du wifi
 *     (kiosk_state()['on'], qui couvre les deux).
 *  - GET cl_streets&bbox=O,S,E,N[&insee=75056][&fresh=1]   → {ok, type: 'FeatureCollection', features, counts, cached, source}
 *        [&extra=rail|building|poi] : une requête à part (voies ferrées et gares, bâtiments, culte / cimetières / écoles) — toujours le cadre seul
 *  - GET cl_places[&bbox=O,S,E,N][&geocode=1][&online=1]   → {ok, items:[…], sent, kiosk}
 *  - GET cl_hidden&ids=1,2,3                              → {ok, hidden:[ids]} : parmi ces personnes, les vivantes, peut-être vivantes ou confidentielles
 *                                                            (« Masquer les personnes vivantes » des exports publics : heritage-carte-libre-export.js) ; rien ne sort
 *  - GET cl_about                                           → les sources et leurs licences
 * Essais : GENEALOGY_TEST=1 + LCNDA_TEST_CL_DIR (overpass.json, ban.json ; calls.log) à la place du réseau ; fichier absent = hors ligne.
 */

const CL_UA = 'LCNDA-genealogie/1.0 (application de bureau ; carte a la demande ; https://github.com/victorbaissait/lcnda)';
const CL_TTL = ['streets' => 180 * 86400, 'ban' => 365 * 86400];
const CL_HOSTS = ['overpass-api.de', 'data.geopf.fr'];
const CL_OVERPASS = 'https://overpass-api.de/api/interpreter';
const CL_BAN = 'https://data.geopf.fr/geocodage/search';
const CL_MAX_SIDE = 0.4;          // degrés : une grande ville (Marseille) tient dedans
const CL_MAX_FEATURES = 40000;
const CL_MAX_BAN = 30;            // adresses cherchées en ligne par appel
const CL_OSM = ['label' => '© contributeurs OpenStreetMap', 'licence' => 'ODbL 1.0', 'url' => 'https://www.openstreetmap.org/copyright'];
const CL_BAN_SRC = ['label' => 'Base Adresse Nationale (Géoplateforme)', 'licence' => 'Licence Ouverte 2.0 (etalab-2.0)', 'url' => 'https://adresse.data.gouv.fr/donnees-nationales'];

function cl_kiosk(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }

/* ═════════════════════ le cache : un fichier par question ═════════════════════ */

function cl_cache_dir(bool $create = false): string
{
    $d = rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : (defined('DATA_DIR') ? DATA_DIR : sys_get_temp_dir())), '/') . '/cache/carte-libre';
    if ($create && !is_dir($d)) { @mkdir($d, 0775, true); }
    return $d;
}
function cl_cache_get(string $key): ?array
{
    $f = cl_cache_dir() . '/' . sha1($key) . '.json';
    if (!is_file($f)) { return null; }
    $j = json_decode((string) @file_get_contents($f), true);
    return is_array($j) && isset($j['data']) ? $j : null;
}
function cl_cache_put(string $key, array $data): void
{
    @file_put_contents(cl_cache_dir(true) . '/' . sha1($key) . '.json', json_encode(['key' => $key, 'at' => time(), 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

/* ═════════════════════ le réseau ═════════════════════ */

function cl_test_dir(): string
{
    $dir = (string) getenv('LCNDA_TEST_CL_DIR');
    return getenv('GENEALOGY_TEST') === '1' && $dir !== '' ? $dir : '';
}
/** GET (ou POST si $post) → corps brut ; $step nomme le fichier d'essai */
function cl_http(string $step, string $url, ?array $post = null, int $max = 40_000_000): string
{
    if (cl_kiosk()) { throw new RuntimeException(i18n_t('Mode consultation : rien n’est envoyé à un site extérieur.')); } // garde-fou : jamais en consultation
    if (($dir = cl_test_dir()) !== '') {
        @file_put_contents($dir . '/calls.log', $step . ' ' . $url . ($post ? ' ' . http_build_query($post) : '') . "\n", FILE_APPEND);
        $f = $dir . '/' . preg_replace('/[^A-Za-z0-9_.-]/', '', $step);
        if (!is_file($f)) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.')); }
        return (string) file_get_contents($f);
    }
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Recherche impossible : PHP n’a pas l’extension curl.')); }
    $host = strtolower((string) parse_url($url, PHP_URL_HOST));
    if (!in_array($host, CL_HOSTS, true)) { throw new RuntimeException('Adresse refusée.'); }
    $body = ''; $too = false;
    $ch = curl_init($url);
    $opt = [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 120, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_USERAGENT => CL_UA, CURLOPT_HTTPHEADER => ['Accept: application/json'],
        CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$too, $max) { $body .= $chunk; if (strlen($body) > $max) { $too = true; return 0; } return strlen($chunk); }];
    if ($post !== null) { $opt[CURLOPT_POST] = true; $opt[CURLOPT_POSTFIELDS] = http_build_query($post); }
    curl_setopt_array($ch, $opt + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
    curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $err = curl_errno($ch) ? curl_strerror(curl_errno($ch)) : '';
    unset($ch);
    if ($too) { throw new RuntimeException(i18n_t('Trop de rues dans ce cadre : rapproche-toi (un quartier, une petite ville).')); }
    if ($code === 0) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.') . ($err !== '' ? " ({$err})" : '')); }
    if ($code === 429 || $code === 503 || $code === 504) { throw new RuntimeException(i18n_t('Le site est très demandé en ce moment : réessaie dans une minute.')); }
    if ($code < 200 || $code >= 300) { throw new RuntimeException(i18n_t('Le site répond {code}.', ['code' => (string) $code])); }
    return $body;
}

/* ═════════════════════ le cadre ═════════════════════ */

/** « O,S,E,N » → [ouest, sud, est, nord] arrondis vers l'extérieur (4 décimales, ~11 m) ; une exception si illisible ou trop grand */
function cl_bbox(string $raw, bool $required = true): ?array
{
    $raw = trim($raw);
    if ($raw === '') { if ($required) { throw new LcndaBadInput(i18n_t('Il manque le cadre de la carte.')); } return null; }
    $p = array_map('trim', explode(',', $raw));
    if (count($p) !== 4 || array_filter($p, static fn($v) => !is_numeric($v))) { throw new LcndaBadInput(i18n_t('Cadre illisible.')); }
    [$w, $s, $e, $n] = array_map('floatval', $p);
    if ($w >= $e || $s >= $n || $s < -90 || $n > 90 || $w < -180 || $e > 180) { throw new LcndaBadInput(i18n_t('Cadre illisible.')); }
    $w = floor($w * 1e4) / 1e4; $s = floor($s * 1e4) / 1e4; $e = ceil($e * 1e4) / 1e4; $n = ceil($n * 1e4) / 1e4;
    return [$w, $s, $e, $n];
}
const CL_F = '%.4F';
function cl_bbox_text(array $b): string { return sprintf(CL_F . ',' . CL_F . ',' . CL_F . ',' . CL_F, ...$b); }

/* ═════════════════════ 1. rues, eau, parcs (Overpass) ═════════════════════ */

/** la requête Overpass : le cadre (et le code INSEE pour la limite), rien d'autre */
/** 🏙 les « en plus » (une requête à part, gardée à part) : voies ferrées et gares, bâtiments, lieux de culte / cimetières / écoles */
const CL_EXTRA = [
    'rail' => 'way["railway"~"^(rail|light_rail|tram|subway|narrow_gauge)$"];node["railway"~"^(station|halt)$"];',
    'building' => 'way["building"];',
    'poi' => 'nwr["amenity"~"^(place_of_worship|grave_yard|school)$"];way["landuse"="cemetery"];rel["landuse"="cemetery"];',
];
function cl_overpass_ql(array $b, string $insee, string $extra = ''): string
{
    [$w, $s, $e, $n] = $b;
    $box = sprintf(CL_F . ',' . CL_F . ',' . CL_F . ',' . CL_F, $s, $w, $n, $e);
    if (isset(CL_EXTRA[$extra])) { return "[out:json][timeout:90][maxsize:268435456][bbox:{$box}];(" . CL_EXTRA[$extra] . ');out geom qt;'; }
    $hw = 'motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|road|service|track|path|footway|cycleway|steps|bridleway';
    $ql = "[out:json][timeout:90][maxsize:268435456][bbox:{$box}];("
        . "way[\"highway\"~\"^({$hw})$\"];"
        . 'way["waterway"~"^(river|stream|canal|riverbank|dock)$"];way["natural"="water"];rel["natural"="water"];'
        . 'way["leisure"="park"];rel["leisure"="park"];way["landuse"="forest"];rel["landuse"="forest"];way["natural"="wood"];rel["natural"="wood"];'
        . ');out geom qt;';
    if ($insee !== '') { $ql .= 'rel["boundary"="administrative"]["ref:INSEE"="' . $insee . '"];out geom qt;'; }
    return $ql;
}
/** Douglas-Peucker sur [[lon, lat]…] (degrés) */
function cl_simplify(array $pts, float $tol = 0.00002): array
{
    $n = count($pts);
    if ($n < 3) { return $pts; }
    $k = cos(deg2rad((float) $pts[0][1])); $keep = array_fill(0, $n, false); $keep[0] = $keep[$n - 1] = true;
    $stack = [[0, $n - 1]];
    while ($stack) {
        [$a, $b] = array_pop($stack); $md = -1.0; $mi = -1;
        $ax = $pts[$a][0] * $k; $ay = $pts[$a][1]; $dx = $pts[$b][0] * $k - $ax; $dy = $pts[$b][1] - $ay; $l = $dx * $dx + $dy * $dy;
        for ($i = $a + 1; $i < $b; $i++) {
            $px = $pts[$i][0] * $k; $py = $pts[$i][1];
            $t = $l > 0 ? max(0.0, min(1.0, (($px - $ax) * $dx + ($py - $ay) * $dy) / $l)) : 0.0;
            $d = hypot($ax + $t * $dx - $px, $ay + $t * $dy - $py);
            if ($d > $md) { $md = $d; $mi = $i; }
        }
        if ($md > $tol) { $keep[$mi] = true; $stack[] = [$a, $mi]; $stack[] = [$mi, $b]; }
    }
    $out = [];
    foreach ($pts as $i => $p) { if ($keep[$i]) { $out[] = $p; } }
    return $out;
}
function cl_line(array $geom): array
{
    $pts = [];
    foreach ($geom as $g) { if (isset($g['lat'], $g['lon'])) { $pts[] = [round((float) $g['lon'], 5), round((float) $g['lat'], 5)]; } }
    return $pts;
}
/** les morceaux (chemins d'une relation) mis bout à bout → anneaux fermés ; les bouts qui ne ferment pas restent des lignes */
function cl_join(array $parts): array
{
    $rings = []; $open = [];
    $parts = array_values(array_filter($parts, static fn($p) => count($p) > 1));
    while ($parts) {
        $cur = array_shift($parts);
        $grew = true;
        while ($cur[0] !== end($cur) && $grew) {
            $grew = false;
            foreach ($parts as $i => $p) {
                $last = end($cur);
                if ($p[0] === $last) { array_pop($cur); $cur = array_merge($cur, $p); }
                elseif (end($p) === $last) { array_pop($cur); $cur = array_merge($cur, array_reverse($p)); }
                elseif (end($p) === $cur[0]) { array_pop($p); $cur = array_merge($p, $cur); }
                elseif ($p[0] === $cur[0]) { $r = array_reverse($p); array_pop($r); $cur = array_merge($r, $cur); }
                else { continue; }
                unset($parts[$i]); $grew = true; break;
            }
        }
        if (count($cur) > 3 && $cur[0] === end($cur)) { $rings[] = $cur; } else { $open[] = $cur; }
    }
    return [$rings, $open];
}
/** la sorte d'une voie : avenue (grandes), rue, chemin ; null = laissée de côté (petit passage sans nom) */
function cl_road_kind(string $hw, string $name): ?string
{
    if (in_array($hw, ['motorway', 'trunk', 'primary', 'secondary'], true) || preg_match('/^(avenue|boulevard|cours|bd)\b/iu', $name)) { return 'avenue'; }
    if (in_array($hw, ['tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian', 'road'], true)) { return 'rue'; }
    if ($hw === 'track' || $name !== '') { return 'chemin'; }
    return null;
}
/** une réponse Overpass → des objets GeoJSON simplifiés, rangés par calque (street, water, park, boundary) */
function cl_osm_features(array $j, string $extra = ''): array
{
    $out = []; $counts = ['street' => 0, 'water' => 0, 'park' => 0, 'boundary' => 0, 'rail' => 0, 'building' => 0, 'poi' => 0]; $truncated = false;
    foreach ($j['elements'] ?? [] as $el) {
        if (count($out) >= CL_MAX_FEATURES) { $truncated = true; break; }
        $t = is_array($el['tags'] ?? null) ? $el['tags'] : [];
        $name = trim((string) ($t['name'] ?? ''));
        $layer = ''; $kind = '';
        if ($extra === 'rail' && isset($t['railway'])) { $layer = 'rail'; $kind = in_array($t['railway'], ['station', 'halt'], true) ? 'station' : (string) $t['railway']; }
        elseif ($extra === 'building' && isset($t['building'])) { $layer = 'building'; $kind = 'building'; }
        elseif ($extra === 'poi' && (($t['amenity'] ?? '') !== '' || ($t['landuse'] ?? '') === 'cemetery')) {
            $a = (string) ($t['amenity'] ?? '');
            $kind = $a === 'place_of_worship' ? 'culte' : ($a === 'school' ? 'ecole' : ($a === 'grave_yard' || ($t['landuse'] ?? '') === 'cemetery' ? 'cimetiere' : ''));
            if ($kind === '') { continue; }
            $layer = 'poi';
        }
        elseif ($extra !== '') { continue; }
        elseif (isset($t['highway'])) { $kind = cl_road_kind((string) $t['highway'], $name); if ($kind === null) { continue; } $layer = 'street'; }
        elseif (($t['boundary'] ?? '') === 'administrative') { $layer = 'boundary'; $kind = 'commune'; }
        elseif (isset($t['waterway'])) { $layer = 'water'; $kind = in_array($t['waterway'], ['riverbank', 'dock'], true) ? 'water' : (string) $t['waterway']; }
        elseif (($t['natural'] ?? '') === 'water') { $layer = 'water'; $kind = 'water'; }
        elseif (($t['leisure'] ?? '') === 'park') { $layer = 'park'; $kind = 'park'; }
        elseif (($t['landuse'] ?? '') === 'forest' || ($t['natural'] ?? '') === 'wood') { $layer = 'park'; $kind = 'wood'; }
        else { continue; }
        $props = ['layer' => $layer, 'k' => $kind, 'osm' => ($el['type'] ?? 'way') . '/' . (int) ($el['id'] ?? 0)] + ($name !== '' ? ['name' => mb_substr($name, 0, 120)] : []);
        if ($layer === 'boundary' && isset($t['ref:INSEE'])) { $props['insee'] = (string) $t['ref:INSEE']; }
        $geom = null;
        if (($el['type'] ?? '') === 'node') {
            if (!isset($el['lat'], $el['lon'])) { continue; }
            $geom = ['type' => 'Point', 'coordinates' => [round((float) $el['lon'], 5), round((float) $el['lat'], 5)]];
        } elseif (($el['type'] ?? '') === 'way') {
            $pts = cl_line($el['geometry'] ?? []);
            if (count($pts) < 2) { continue; }
            $closed = $pts[0] === end($pts) && count($pts) > 3;
            $area = $closed && ($layer === 'park' || $layer === 'building' || $layer === 'poi' || ($layer === 'water' && $kind === 'water'));
            $pts = cl_simplify($pts);
            if ($area) { if (count($pts) < 4) { continue; } $geom = ['type' => 'Polygon', 'coordinates' => [$pts]]; }
            else { $geom = ['type' => 'LineString', 'coordinates' => $pts]; }
        } elseif (($el['type'] ?? '') === 'relation') {
            $outer = []; $inner = [];
            foreach ($el['members'] ?? [] as $m) {
                if (($m['type'] ?? '') !== 'way' || empty($m['geometry'])) { continue; }
                $role = (string) ($m['role'] ?? '');
                if ($layer === 'boundary' && !in_array($role, ['outer', ''], true)) { continue; }
                if ($role === 'inner') { $inner[] = cl_line($m['geometry']); } else { $outer[] = cl_line($m['geometry']); }
            }
            [$rings, $open] = cl_join($outer);
            [$holes] = cl_join($inner);
            $rings = array_map('cl_simplify', $rings); $holes = array_map('cl_simplify', $holes);
            if ($rings) {
                // chaque trou dans l'anneau qui contient son premier point
                $polys = array_map(static fn($r) => [$r], $rings);
                foreach ($holes as $h) { foreach ($polys as $i => $p) { if (cl_in_ring((float) $h[0][0], (float) $h[0][1], $p[0])) { $polys[$i][] = $h; break; } } }
                $geom = count($polys) === 1 ? ['type' => 'Polygon', 'coordinates' => $polys[0]] : ['type' => 'MultiPolygon', 'coordinates' => $polys];
            } elseif ($open) {
                $geom = ['type' => 'MultiLineString', 'coordinates' => array_map('cl_simplify', $open)];
            }
        }
        if (!$geom) { continue; }
        $out[] = ['type' => 'Feature', 'geometry' => $geom, 'properties' => $props];
        $counts[$layer]++;
    }
    return [$out, $counts, $truncated];
}
function cl_in_ring(float $x, float $y, array $r): bool
{
    $c = false;
    for ($i = 0, $j = count($r) - 1; $i < count($r); $j = $i++) {
        [$xi, $yi] = $r[$i]; [$xj, $yj] = $r[$j];
        if ((($yi > $y) !== ($yj > $y)) && $x < ($xj - $xi) * ($y - $yi) / (($yj - $yi) ?: 1e-12) + $xi) { $c = !$c; }
    }
    return $c;
}
function cl_streets(array $q): array
{
    $b = cl_bbox((string) ($q['bbox'] ?? ''));
    if ($b[2] - $b[0] > CL_MAX_SIDE || $b[3] - $b[1] > CL_MAX_SIDE) {
        return ['ok' => false, 'too_big' => true, 'message' => i18n_t('Cadre trop grand pour les rues : rapproche-toi (une ville, un quartier).')];
    }
    $insee = preg_match('/^(\d[\dAB]\d{3})$/', (string) ($q['insee'] ?? ''), $m) ? $m[1] : '';
    $extra = isset(CL_EXTRA[(string) ($q['extra'] ?? '')]) ? (string) $q['extra'] : '';
    if ($extra !== '') { $insee = ''; }
    $key = 'streets:' . cl_bbox_text($b) . ':' . $insee . ($extra !== '' ? ':' . $extra : '');
    $c = cl_cache_get($key);
    $fresh = !empty($q['fresh']);
    $meta = ['source' => CL_OSM, 'bbox' => $b, 'insee' => $insee] + ($extra !== '' ? ['extra' => $extra] : []);
    if ($c && (!$fresh || cl_kiosk()) && ((int) $c['at'] > time() - CL_TTL['streets'] || cl_kiosk())) {
        return $c['data'] + $meta + ['cached' => true, 'fetched_at' => (int) $c['at']];
    }
    if (cl_kiosk()) {
        if ($c) { return $c['data'] + $meta + ['cached' => true, 'stale' => true, 'fetched_at' => (int) $c['at']]; }
        return ['ok' => false, 'kiosk' => true, 'message' => i18n_t('Mode consultation : les rues ne sont pas téléchargées (rien n’est envoyé à un site extérieur).')] + $meta;
    }
    try {
        $raw = cl_http($extra !== '' ? "overpass-{$extra}.json" : 'overpass.json', CL_OVERPASS, ['data' => cl_overpass_ql($b, $insee, $extra)]);
        $j = json_decode($raw, true);
        if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du site.')); }
        if (!empty($j['remark']) && empty($j['elements'])) { throw new RuntimeException(i18n_t('Le site est très demandé en ce moment : réessaie dans une minute.')); }
        [$features, $counts, $truncated] = cl_osm_features($j, $extra);
        $data = ['ok' => true, 'type' => 'FeatureCollection', 'features' => $features, 'counts' => $counts, 'truncated' => $truncated];
    } catch (Throwable $e) {
        if ($c) { return $c['data'] + $meta + ['cached' => true, 'stale' => true, 'fetched_at' => (int) $c['at']]; }
        return ['ok' => false, 'offline' => true, 'message' => $e->getMessage()] + $meta;
    }
    cl_cache_put($key, $data);
    return $data + $meta + ['cached' => false, 'fetched_at' => time()];
}

/* ═════════════════════ 2. lieux de la famille à l'adresse ═════════════════════ */

function cl_cols(PDO $pdo, string $table): array
{
    static $memo = [];
    try { return $memo[$table] ??= array_column($pdo->query('PRAGMA table_info(' . $table . ')')->fetchAll(PDO::FETCH_ASSOC), 'name'); } catch (Throwable $_) { return []; }
}
function cl_fold(string $s): string
{
    $s = mb_strtolower($s);
    $s = strtr($s, ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'œ' => 'oe', 'æ' => 'ae', 'ÿ' => 'y', '’' => "'"]);
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', $s));
}
const CL_STREET_WORDS = '/^(rue|ruelle|avenue|boulevard|place|impasse|passage|quai|cours|chemin|cite|villa|square|allee|faubourg|carrefour|pont|port|galerie|sentier|cul de sac|chaussee|route|porte|parvis|promenade|esplanade|rond point|cour|hameau|barriere|marche|enclos|clos|petite rue|grande rue|vieille rue|r|av|bd|bld|boul|pl|imp|pass|fg|fbg|faub|sq|all|ch|crs)\b/';
/** « 12 bis, rue de la Paix, Paris 2e » → {house: '12 bis', street: 'rue de la Paix'} ; null si on n'y voit pas de rue (même règle que heritage-boussole-rues.js) */
function cl_parse_address(string $text): ?array
{
    $s = trim((string) preg_replace('/\s+/u', ' ', $text));
    if ($s === '') { return null; }
    $carry = '';
    foreach (preg_split('/\s*[,;]\s*/u', $s) as $p) {
        if (preg_match('/^\d+\s*(?:bis|ter|quater|[a-d])?\.?$/iu', $p)) { $carry = trim((string) preg_replace('/\s+/', ' ', rtrim($p, '.'))); continue; }
        $house = $carry; $carry = '';
        if (preg_match('/^(\d+\s*(?:bis|ter|quater|[a-d])?)\s*,?\s+(.+)$/iu', $p, $m)) { $house = trim((string) preg_replace('/\s+/', ' ', $m[1])); $p = $m[2]; }
        if (preg_match(CL_STREET_WORDS, cl_fold($p))) { return ['house' => $house, 'street' => mb_substr(rtrim(trim($p), '.'), 0, 120)]; }
    }
    return null;
}
/** les personnes vivantes, peut-être vivantes ou confidentielles parmi $ids : [id => true] */
function cl_hidden_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    if (!$ids) { return []; }
    $hidden = []; $now = (int) date_ici('Y');
    foreach (array_chunk($ids, 400) as $chunk) {
        $mk = implode(',', array_fill(0, count($chunk), '?'));
        $st = $pdo->prepare("SELECT p.id, p.living_status, p.is_private,
                (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL) AS by,
                (SELECT MIN(e.year) FROM events e WHERE e.person_id=p.id AND e.year IS NOT NULL) AS fy,
                (SELECT COUNT(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM')) AS dead
            FROM persons p WHERE p.id IN ($mk)");
        $st->execute($chunk);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $y = $r['by'] !== null ? (int) $r['by'] : ($r['fy'] !== null ? (int) $r['fy'] : null);
            $old = $y !== null && $y <= $now - 100;
            if ((int) $r['is_private'] === 1 || $r['living_status'] === 'living' || ((int) $r['dead'] === 0 && $r['living_status'] !== 'deceased' && !$old)) { $hidden[(int) $r['id']] = true; }
        }
    }
    return $hidden;
}
/** les événements et recensements qui ont une adresse ou un point précis : [{key, kind, id, year, tag, address, house, street, place, insee, lat, lon, plat, plon, persons, hidden, private}] */
function cl_family_items(PDO $pdo, ?array $bbox): array
{
    $ec = cl_cols($pdo, 'events'); $pc = cl_cols($pdo, 'places'); $cc = cl_cols($pdo, 'census_records');
    $precise = in_array('precise_lat', $ec, true) ? 'e.precise_lat, e.precise_lon' : 'NULL AS precise_lat, NULL AS precise_lon';
    $priv = in_array('is_private', $ec, true) ? 'e.is_private' : '0 AS is_private';
    $insee = in_array('admin4_code', $pc, true) ? "COALESCE(pl.admin4_code,'') AS insee" : "'' AS insee";
    $items = [];
    $where = in_array('precise_lat', $ec, true) ? "(TRIM(COALESCE(e.address,''))<>'' OR e.precise_lat IS NOT NULL)" : "TRIM(COALESCE(e.address,''))<>''";
    $rows = $pdo->query("SELECT e.id, e.person_id, e.year, e.date_text, COALESCE(e.address,'') AS address, COALESCE(t.gedcom_tag,'') AS tag, COALESCE(t.label,'') AS type_label, $precise, $priv,
            f.partner1_id, f.partner2_id, COALESCE(pl.name,'') AS place, pl.latitude AS plat, pl.longitude AS plon, $insee
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id LEFT JOIN places pl ON pl.id=e.place_id
        WHERE $where ORDER BY COALESCE(e.year, 9999), e.id LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as $r) {
        $persons = array_values(array_filter([(int) $r['person_id'], (int) $r['partner1_id'], (int) $r['partner2_id']]));
        $items[] = ['key' => 'e' . $r['id'], 'kind' => 'event', 'id' => (int) $r['id'], 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'tag' => (string) $r['tag'], 'type' => (string) $r['type_label'],
            'address' => trim((string) $r['address']), 'place' => (string) $r['place'], 'insee' => (string) $r['insee'],
            'lat' => is_numeric($r['precise_lat']) ? (float) $r['precise_lat'] : null, 'lon' => is_numeric($r['precise_lon']) ? (float) $r['precise_lon'] : null,
            'plat' => is_numeric($r['plat']) ? (float) $r['plat'] : null, 'plon' => is_numeric($r['plon']) ? (float) $r['plon'] : null, 'persons' => $persons, 'private' => (int) $r['is_private'] === 1];
    }
    if ($cc) {
        $cprec = in_array('precise_lat', $cc, true) ? 'cr.precise_lat, cr.precise_lon' : 'NULL AS precise_lat, NULL AS precise_lon';
        $cwhere = in_array('precise_lat', $cc, true) ? "(TRIM(COALESCE(cr.address,''))<>'' OR cr.precise_lat IS NOT NULL)" : "TRIM(COALESCE(cr.address,''))<>''";
        $rows = $pdo->query("SELECT cr.id, cr.year, COALESCE(cr.address,'') AS address, $cprec, COALESCE(pl.name,'') AS place, pl.latitude AS plat, pl.longitude AS plon, $insee,
                (SELECT GROUP_CONCAT(cm.person_id) FROM census_members cm WHERE cm.census_id=cr.id AND cm.person_id IS NOT NULL) AS people
            FROM census_records cr LEFT JOIN places pl ON pl.id=cr.place_id WHERE $cwhere ORDER BY cr.year, cr.id LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $persons = array_values(array_filter(array_map('intval', explode(',', (string) $r['people']))));
            if (!$persons) { continue; } // un foyer transcrit sans personne de la base : pas un lieu de la famille
            $items[] = ['key' => 'c' . $r['id'], 'kind' => 'census', 'id' => (int) $r['id'], 'year' => (int) $r['year'], 'tag' => 'CENS', 'type' => 'Recensement',
                'address' => trim((string) $r['address']), 'place' => (string) $r['place'], 'insee' => (string) $r['insee'],
                'lat' => is_numeric($r['precise_lat']) ? (float) $r['precise_lat'] : null, 'lon' => is_numeric($r['precise_lon']) ? (float) $r['precise_lon'] : null,
                'plat' => is_numeric($r['plat']) ? (float) $r['plat'] : null, 'plon' => is_numeric($r['plon']) ? (float) $r['plon'] : null, 'persons' => $persons, 'private' => false];
        }
    }
    // dans le cadre (le point précis, sinon la commune, à 3 km près)
    if ($bbox) {
        [$w, $s, $e, $n] = $bbox; $m = 0.03;
        $items = array_values(array_filter($items, static function ($it) use ($w, $s, $e, $n, $m) {
            $la = $it['lat'] ?? $it['plat']; $lo = $it['lon'] ?? $it['plon'];
            return $la !== null && $lo !== null && $lo >= $w - $m && $lo <= $e + $m && $la >= $s - $m && $la <= $n + $m;
        }));
    }
    return $items;
}
/** ce qu'on envoie au géocodage : numéro, rue, commune (code INSEE à part) — rien d'autre */
function cl_ban_query(array $it): ?array
{
    $a = cl_parse_address((string) $it['address']);
    if (!$a) { return null; }
    $city = trim((string) preg_replace('/\s*[,(].*$/u', '', (string) $it['place']));
    $city = trim((string) preg_replace('/\b(\d{1,2})\s*(e|er|ème|eme)\b.*$/iu', '', $city)); // « Paris 12e » → « Paris » (le code INSEE dit l'arrondissement)
    $q = trim(($a['house'] !== '' ? $a['house'] . ' ' : '') . $a['street'] . ($city !== '' ? ', ' . $city : ''));
    $insee = preg_match('/^\d[\dAB]\d{3}$/', (string) $it['insee']) ? (string) $it['insee'] : '';
    return ['q' => mb_substr($q, 0, 160), 'insee' => $insee, 'house' => $a['house'], 'street' => $a['street']];
}
function cl_places(PDO $pdo, array $q): array
{
    $bbox = cl_bbox((string) ($q['bbox'] ?? ''), false);
    $kiosk = cl_kiosk();
    $items = cl_family_items($pdo, $bbox);
    $hidden = cl_hidden_people($pdo, array_merge(...array_map(static fn($i) => $i['persons'], $items ?: [['persons' => []]])));
    // les noms (pour la bulle, dans la page seulement)
    $ids = array_values(array_unique(array_merge(...array_map(static fn($i) => $i['persons'], $items ?: [['persons' => []]]))));
    $names = [];
    foreach (array_chunk($ids, 400) as $chunk) {
        $st = $pdo->prepare('SELECT id, first_name, last_name FROM persons WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')'); $st->execute($chunk);
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) { $names[(int) $r['id']] = trim(trim((string) $r['first_name']) . ' ' . trim((string) $r['last_name'])); }
    }
    // la même adresse déjà placée dans la base
    $known = [];
    foreach ($items as $it) { if ($it['lat'] !== null && $it['address'] !== '') { $known[cl_fold($it['address'] . '|' . $it['place'])] = [$it['lat'], $it['lon']]; } }
    $geocode = !empty($q['geocode']); $online = $geocode && !empty($q['online']) && !$kiosk; $sent = 0; $refused = 0;
    $out = [];
    foreach ($items as $it) {
        $who = array_values(array_filter($it['persons'], static fn($p) => !($kiosk && isset($hidden[$p]))));
        if ($kiosk && ($it['private'] || !$who)) { continue; } // consultation : ni vivants ni confidentiels
        $isHidden = $it['private'] || (bool) array_filter($it['persons'], static fn($p) => isset($hidden[$p]));
        $a = $it['address'] !== '' ? cl_parse_address($it['address']) : null;
        $row = ['key' => $it['key'], 'kind' => $it['kind'], 'id' => $it['id'], 'year' => $it['year'], 'tag' => $it['tag'], 'type' => $it['type'], 'address' => $it['address'],
            'house' => $a['house'] ?? '', 'street' => $a['street'] ?? '', 'place' => $it['place'], 'insee' => $it['insee'], 'plat' => $it['plat'], 'plon' => $it['plon'],
            'persons' => array_map(static fn($p) => ['id' => $p, 'name' => $names[$p] ?? ''], $who), 'living' => $isHidden, 'lat' => null, 'lon' => null, 'precision' => 'none', 'via' => ''];
        if ($it['lat'] !== null) { $row['lat'] = $it['lat']; $row['lon'] = $it['lon']; $row['precision'] = 'exact'; $row['via'] = 'base'; }
        elseif ($it['address'] !== '' && isset($known[cl_fold($it['address'] . '|' . $it['place'])])) { [$row['lat'], $row['lon']] = $known[cl_fold($it['address'] . '|' . $it['place'])]; $row['precision'] = 'exact'; $row['via'] = 'base'; }
        elseif ($geocode && ($bq = cl_ban_query($it))) {
            $key = 'ban:' . cl_fold($bq['q']) . ':' . $bq['insee'];
            $c = cl_cache_get($key);
            if ($c) { $g = $c['data']; }
            elseif ($online && !$isHidden && $sent < CL_MAX_BAN) {
                $g = null;
                try {
                    if ($sent > 0) { usleep(cl_test_dir() !== '' ? 0 : 120000); } // moins de 10 par seconde (la limite est 50)
                    $sent++;
                    $j = json_decode(cl_http('ban.json', CL_BAN . '?' . http_build_query(['q' => $bq['q'], 'limit' => 1, 'index' => 'address'] + ($bq['insee'] !== '' ? ['citycode' => $bq['insee']] : []))), true);
                    $f = $j['features'][0] ?? null; $type = (string) ($f['properties']['type'] ?? '');
                    $g = $f && in_array($type, ['housenumber', 'street', 'locality'], true) && (float) ($f['properties']['score'] ?? 0) >= 0.45
                        ? ['lat' => (float) $f['geometry']['coordinates'][1], 'lon' => (float) $f['geometry']['coordinates'][0], 'precision' => $type === 'housenumber' && $bq['house'] !== '' ? 'exact' : 'street', 'label' => (string) ($f['properties']['label'] ?? '')]
                        : ['none' => true];
                    cl_cache_put($key, $g);
                } catch (Throwable $_) { $g = null; }
            } else { $g = null; if ($online && $isHidden) { $refused++; } }
            if (is_array($g) && empty($g['none'])) { $row['lat'] = $g['lat']; $row['lon'] = $g['lon']; $row['precision'] = $g['precision']; $row['via'] = 'ban'; $row['ban_label'] = $g['label'] ?? ''; }
        }
        if ($row['precision'] === 'none' && $row['street'] !== '') { $row['precision'] = 'street_unplaced'; } // la rue est connue, pas encore le point : la page la cherche sur la carte
        $out[] = $row;
    }
    return ['ok' => true, 'items' => $out, 'sent' => $sent, 'refused_living' => $refused, 'kiosk' => $kiosk, 'source' => CL_BAN_SRC];
}

/* ═════════════════════ à propos ═════════════════════ */

function cl_about(): array
{
    return ['ok' => true, 'kiosk' => cl_kiosk(), 'sources' => [
        ['key' => 'osm', 'label' => 'OpenStreetMap (API Overpass)', 'attribution' => CL_OSM['label'], 'licence' => CL_OSM['licence'], 'url' => CL_OSM['url'], 'sent' => 'le cadre de la carte (4 nombres) et le code INSEE de la commune'],
        ['key' => 'ban', 'label' => CL_BAN_SRC['label'], 'attribution' => 'BAN', 'licence' => CL_BAN_SRC['licence'], 'url' => CL_BAN_SRC['url'], 'sent' => 'numéro, rue et commune ; jamais pour une personne vivante ou confidentielle'],
        ['key' => 'ign', 'label' => 'IGN — ADMIN EXPRESS (arrondissements municipaux, livrés avec l’app)', 'attribution' => 'IGN ADMIN EXPRESS', 'licence' => 'Licence Ouverte 2.0', 'url' => 'https://www.data.gouv.fr/fr/datasets/admin-express/', 'sent' => 'rien'],
    ]];
}

function cl_api_get(PDO $pdo, string $action, array $q): array
{
    return match ($action) {
        'cl_streets' => cl_streets($q),
        'cl_places' => cl_places($pdo, $q),
        'cl_about' => cl_about(),
        'cl_hidden' => ['ok' => true, 'hidden' => array_map('intval', array_keys(cl_hidden_people($pdo, array_slice(explode(',', (string) ($q['ids'] ?? '')), 0, 2000))))],
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
