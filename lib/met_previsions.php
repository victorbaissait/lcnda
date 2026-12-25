<?php
declare(strict_types=1);

/**
 * 🌡 Les prévisions pour l'alerte chaleur et gel des animaux : MET Norway, Locationforecast 2.0 (compact).
 * Données sous licences NLOD 2.0 et CC BY 4.0, mention « D’après les données de MET Norway (CC BY 4.0) »
 * (assets/data/met-norway-LICENCES.txt).
 *  · Une connexion seulement quand on clique, jamais en mode consultation ni pour un appareil invité.
 *  · Ce qui part : la position du lieu choisi, arrondie à 2 décimales (environ 1 km), et le nom du programme. Rien d'autre.
 *  · Jamais redemandé avant la date « Expires » de la réponse ; ensuite avec « If-Modified-Since ».
 *  · La réponse est gardée sur l'ordinateur : elle se relit sans Internet, avec sa date.
 * GET (op meteo) : lit seulement ce qui est gardé. POST (op meteo_refresh) : la demande, hors de toute transaction.
 */

const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const MET_UA = 'LCNDA-genealogie/1.0 (logiciel de genealogie installe chez soi)';

function met_dir(): string { return rtrim((string) SHARED_DATA_DIR, '/\\') . '/cache/met-norway'; }
function met_file(string $lat, string $lon): string { return met_dir() . '/' . $lat . '_' . $lon . '.json'; }
function met_read(string $lat, string $lon): ?array
{
    $f = met_file($lat, $lon);
    $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
    return is_array($j) && is_array($j['series'] ?? null) ? $j : null;
}

/** le lieu des prévisions : celui choisi, sinon « La maison » d'un animal qui vit dehors */
function met_place(PDO $pdo, int $id): ?array
{
    if ($id <= 0 && db_table_exists($pdo, 'sp2_docs') && db_table_exists($pdo, 'animal_profiles')) {
        foreach ($pdo->query("SELECT d.data_json, a.home_place_id AS p FROM sp2_docs d JOIN animal_profiles a ON a.pet_id=d.pet_id WHERE d.kind='outdoor' AND a.home_place_id IS NOT NULL ORDER BY d.pet_id") as $r) {
            if (!empty((json_decode((string) $r['data_json'], true) ?: [])['on'])) { $id = (int) $r['p']; break; }
        }
    }
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT id, name, latitude, longitude FROM places WHERE id=CAST(? AS INTEGER)'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$r) { return null; }
    $ok = is_numeric($r['latitude']) && is_numeric($r['longitude']) && abs((float) $r['latitude']) <= 90 && abs((float) $r['longitude']) <= 180
        && !((float) $r['latitude'] === 0.0 && (float) $r['longitude'] === 0.0);
    return ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'lat' => $ok ? number_format((float) $r['latitude'], 2, '.', '') : '', 'lon' => $ok ? number_format((float) $r['longitude'], 2, '.', '') : ''];
}

/** ce que la page reçoit ; un invité ne reçoit ni le nom ni la position du lieu */
function met_answer(?array $place, ?array $c, bool $ro): array
{
    return [
        'place' => $place && !$ro ? ['id' => $place['id'], 'name' => $place['name'], 'located' => $place['lat'] !== ''] : null,
        'forecast' => $c ? ['series' => $c['series'], 'updated' => (string) ($c['updated'] ?? ''), 'fetched' => (int) ($c['fetched'] ?? 0),
            'expires' => (int) ($c['expires'] ?? 0), 'old_version' => !empty($c['old_version'])] : null,
    ];
}

function met_get(PDO $pdo, int $placeId, bool $ro): array
{
    $p = met_place($pdo, $placeId);
    return met_answer($p, $p && $p['lat'] !== '' ? met_read($p['lat'], $p['lon']) : null, $ro);
}

/** la demande elle-même → [code, corps, en-têtes en minuscules] ; dans les essais, des fichiers à la place du réseau */
function met_http(string $url, string $since): array
{
    $dir = getenv('GENEALOGY_TEST') === '1' ? (string) getenv('LCNDA_TEST_MET_DIR') : '';
    if ($dir !== '') {
        @file_put_contents($dir . '/calls.log', $url . ' | ' . $since . "\n", FILE_APPEND);
        if (!is_file($dir . '/headers.json')) { throw new LcndaBadInput('Pas de connexion à Internet : réessaie quand tu seras connecté.'); }
        $h = json_decode((string) file_get_contents($dir . '/headers.json'), true) ?: [];
        return [(int) ($h['code'] ?? 200), is_file($dir . '/body.json') ? (string) file_get_contents($dir . '/body.json') : '', $h];
    }
    if (!function_exists('curl_init')) { throw new LcndaBadInput('Impossible ici : PHP n’a pas l’extension curl.'); }
    $body = ''; $head = [];
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 20, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_USERAGENT => MET_UA, CURLOPT_ENCODING => '', CURLOPT_HTTPHEADER => array_merge(['Accept: application/json'], $since !== '' ? ['If-Modified-Since: ' . $since] : []),
        CURLOPT_HEADERFUNCTION => static function ($c, $line) use (&$head) { $x = explode(':', $line, 2); if (count($x) === 2) { $head[strtolower(trim($x[0]))] = trim($x[1]); } return strlen($line); },
        CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$body) { $body .= $chunk; return strlen($body) > 2_000_000 ? 0 : strlen($chunk); }]
        + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
    $ok = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    unset($ch);
    if ($ok === false || $code === 0) { throw new LcndaBadInput('Pas de connexion à Internet : réessaie quand tu seras connecté.'); }
    return [$code, $body, ['expires' => $head['expires'] ?? '', 'last_modified' => $head['last-modified'] ?? '']];
}

/** au clic : la réponse gardée tant qu'elle n'a pas expiré, sinon une demande à MET Norway */
function met_refresh(PDO $pdo, int $placeId, bool $ro): array
{
    if ($ro) { throw new LcndaBadInput('Mode consultation : rien à modifier.'); }
    $p = met_place($pdo, $placeId);
    if (!$p) { throw new LcndaBadInput('Choisis d’abord le lieu des prévisions.'); }
    if ($p['lat'] === '') { throw new LcndaBadInput('Ce lieu n’a pas encore de position sur la carte : complète-le, ou choisis-en un autre.'); }
    $c = met_read($p['lat'], $p['lon']);
    if ($c && (int) ($c['expires'] ?? 0) > time()) { return met_answer($p, $c, false) + ['asked' => false]; }
    [$code, $body, $h] = met_http(MET_URL . '?lat=' . $p['lat'] . '&lon=' . $p['lon'], (string) ($c['last_modified'] ?? ''));
    $exp = strtotime((string) ($h['expires'] ?? '')) ?: 0;
    if ($code === 304 && $c) {
        $c['fetched'] = time();
    } elseif ($code === 200 || $code === 203) {
        $j = json_decode($body, true);
        $series = [];
        foreach ((array) ($j['properties']['timeseries'] ?? []) as $t) {
            $v = $t['data']['instant']['details']['air_temperature'] ?? null;
            if (is_string($t['time'] ?? null) && (is_int($v) || is_float($v))) { $series[] = [$t['time'], (float) $v]; }
        }
        if (!$series) { throw new LcndaBadInput('La réponse de MET Norway est illisible : réessaie plus tard.'); }
        $c = ['series' => $series, 'updated' => (string) ($j['properties']['meta']['updated_at'] ?? ''), 'fetched' => time(),
            'last_modified' => (string) ($h['last_modified'] ?? ''), 'old_version' => $code === 203];
    } elseif ($code === 429) {
        throw new LcndaBadInput('MET Norway reçoit trop de demandes : réessaie plus tard.');
    } else {
        throw new LcndaBadInput('MET Norway ne donne pas les prévisions pour le moment : réessaie plus tard.');
    }
    $c['expires'] = $exp > time() ? $exp : time() + 1800;
    if (!is_dir(met_dir())) { @mkdir(met_dir(), 0700, true); }
    @file_put_contents(met_file($p['lat'], $p['lon']), (string) json_encode($c), LOCK_EX);
    return met_answer($p, $c, false) + ['asked' => true];
}
