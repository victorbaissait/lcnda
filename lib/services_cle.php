<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔑 Services avec ma clé (maquette VALIDÉE : docs/design/services-avec-cle.html — les 9 idées cochées ; l'IA en ligne n'est PAS faite).
 *
 *   🌍 GeoNames (lieux du monde)      📷 Mapillary (la rue aujourd'hui)   ✍️ eScriptorium (lire l'écriture sur un serveur)
 *   🌐 LibreTranslate (traduire)      📚 Zotero (relire ma bibliothèque)   ☁️ WebDAV / S3 (copie de secours chiffrée)
 *   📱 ntfy (message au téléphone)    📅 CalDAV (agenda synchronisé)      ✉️ SMTP (invitations de la cousinade)
 *
 *  Les mêmes règles pour tous :
 *   - éteint tant qu'il n'y a pas de clé (svk_get_key, lib/services_cle_cles.php : seule porte vers « 🔑 Mes clés ») ;
 *   - chaque service dit ce qui part (registre) ; rien sur une personne vivante ou une fiche confidentielle, sauf la case
 *     « personnes vivantes » cochée pour CE service — et jamais une fiche confidentielle ;
 *   - invités du réseau, mode consultation, kiosque : jamais, aucune connexion (POST refusé par kiosk_guard, et revérifié ici) ;
 *   - tout part du serveur (lib/services_cle_net.php : hôte du service seulement, anti-SSRF, délai et taille bornés, XML sans
 *     entités) ; ce qui revient est nettoyé et sera échappé à l'affichage ; source et licence ↗ gardées avec ;
 *   - les mots de passe ne sont jamais dans la base, un journal, un export ou une sauvegarde : seuls les réglages sans secret
 *     (adresses, identifiants, cases) sont dans app_settings « lcnda-services-cle » (jamais envoyés à la page d'un invité).
 *
 *  API : GET svk_status (lecture seule, aucun réseau) ; POST svk_write {op, …}. La suite (copie de secours, ntfy, CalDAV, SMTP) :
 *  lib/services_cle_b.php. Essais : tests/test-services-cle.js (faux serveurs locaux, jamais un vrai service).
 */

require_once __DIR__ . '/services_cle_cles.php';
require_once __DIR__ . '/services_cle_net.php';
require_once __DIR__ . '/services_cle_b.php';
require_once __DIR__ . '/envoi_prive.php'; // 🔒 ce qui ne part jamais : la même règle pour tous les services en ligne

const SVK_OPT_KEY = 'lcnda-services-cle';
const SVK_ZOTERO_KEY = 'lcnda-services-cle-zotero';

function svk_defaults(): array
{
    return [
        'geonames' => [],
        'mapillary' => [],
        'escriptorium' => ['url' => '', 'project' => '', 'model' => '', 'script' => 'Latin', 'allow_living' => false, 'private_ok' => false],
        'libretranslate' => ['url' => 'https://libretranslate.com', 'allow_living' => false, 'private_ok' => false],
        'zotero' => ['library' => 'user', 'lib_id' => ''],
        'backup' => ['kind' => 'webdav', 'url' => '', 'user' => '', 's3_endpoint' => '', 's3_region' => 'us-east-1', 's3_bucket' => '', 's3_access' => '', 's3_prefix' => 'lcnda',
            'auto' => true, 'every_hours' => 24, 'keep' => 5, 'private_ok' => false, 'last' => null, 'last_error' => null, 'pending' => 0],
        'ntfy' => ['server' => 'https://ntfy.sh', 'topic' => '', 'ev_vol' => true, 'ev_backup' => true, 'ev_birthday' => false, 'names' => false, 'allow_living' => false, 'private_ok' => false, 'last_birthday' => ''],
        'caldav' => ['url' => '', 'user' => '', 'g_birth' => true, 'g_union' => true, 'g_death' => false, 'g_feast' => false, 'cousinades' => true, 'allow_living' => false, 'private_ok' => false, 'last' => null],
        'smtp' => ['host' => '', 'port' => 587, 'security' => 'starttls', 'user' => '', 'from' => '', 'from_name' => '', 'per_hour' => 60, 'private_ok' => false],
    ];
}

/** les réglages (sans aucun secret) ; lecture seule */
function svk_options(PDO $pdo): array
{
    $raw = null;
    try { $raw = $pdo->query("SELECT value FROM app_settings WHERE key='" . SVK_OPT_KEY . "'")->fetchColumn(); } catch (Throwable $_) {}
    $j = json_decode((string) ($raw ?: ''), true); $j = is_array($j) ? $j : [];
    $out = [];
    foreach (svk_defaults() as $k => $d) { $out[$k] = (is_array($j[$k] ?? null) ? array_intersect_key($j[$k], $d) : []) + $d; }
    return $out;
}

function svk_options_save(PDO $pdo, array $o): void
{
    $pdo->prepare('INSERT INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP')
        ->execute([SVK_OPT_KEY, json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

/** un changement de réglages venu de la page : chaque champ revérifié (aucun secret accepté ici) */
function svk_options_patch(PDO $pdo, array $patch): array
{
    $o = svk_options($pdo); $d = svk_defaults();
    foreach ($patch as $svc => $vals) {
        if (!isset($d[$svc]) || !is_array($vals)) { continue; }
        foreach ($vals as $k => $v) {
            if (!array_key_exists($k, $d[$svc]) || in_array($k, ['last', 'last_error', 'last_birthday'], true)) { continue; }
            $def = $d[$svc][$k];
            if (is_bool($def)) { $o[$svc][$k] = (bool) $v; continue; }
            if (is_int($def)) { $o[$svc][$k] = max(0, min(100000, (int) $v)); continue; }
            $s = svk_txt($v, 300);
            if (in_array($k, ['url', 's3_endpoint', 'server'], true) && $s !== '') {
                $priv = !empty($vals['private_ok'] ?? $o[$svc]['private_ok'] ?? false);
                if (svk_user_url($s, $priv) === '') { throw new LcndaBadInput(i18n_t('Adresse refusée : https seulement (http seulement pour « Serveur de mon réseau »), sans identifiant dans l’adresse.')); }
                $s = rtrim($s, '/');
            }
            if ($k === 'security' && !in_array($s, ['starttls', 'tls'], true)) { $s = 'starttls'; }
            if ($k === 'kind' && !in_array($s, ['webdav', 's3'], true)) { $s = 'webdav'; }
            if ($k === 'library' && !in_array($s, ['user', 'group'], true)) { $s = 'user'; }
            if ($k === 'lib_id' && $s !== '' && !preg_match('/^\d{1,12}$/', $s)) { throw new LcndaBadInput(i18n_t('Le numéro de bibliothèque Zotero est un nombre.')); }
            if ($k === 'topic' && $s !== '' && !preg_match('/^[A-Za-z0-9_-]{1,64}$/', $s)) { throw new LcndaBadInput(i18n_t('Le nom du canal ntfy : lettres, chiffres, - et _ seulement.')); }
            if (in_array($k, ['from', 'user'], true) && $svc === 'smtp' && $k === 'from' && $s !== '' && !filter_var($s, FILTER_VALIDATE_EMAIL)) { throw new LcndaBadInput(i18n_t('Adresse d’expéditeur invalide.')); }
            if ($k === 'from_name') { $s = str_replace(['"', "\r", "\n"], '', $s); }
            if (in_array($k, ['project', 'model'], true) && $s !== '' && !preg_match('/^\d{1,10}$/', $s)) { throw new LcndaBadInput(i18n_t('Un numéro est attendu.')); }
            if ($k === 's3_bucket' && $s !== '' && !preg_match('/^[a-z0-9][a-z0-9.-]{1,62}$/', $s)) { throw new LcndaBadInput(i18n_t('Nom de compartiment S3 invalide.')); }
            if ($k === 's3_prefix') { $s = trim((string) preg_replace('/[^A-Za-z0-9_\/-]/', '', $s), '/'); }
            if ($k === 's3_region' && !preg_match('/^[a-z0-9-]{1,40}$/', $s)) { $s = 'us-east-1'; }
            if ($k === 'host' && $s !== '' && !preg_match('/^[A-Za-z0-9.-]{1,253}$|^\[[0-9a-fA-F:]+\]$|^\d{1,3}(\.\d{1,3}){3}$/', $s)) { throw new LcndaBadInput(i18n_t('Nom de serveur invalide.')); }
            // une autre adresse, un autre agenda : ce qui a été envoyé à l'ancien n'est pas dans le nouveau
            if ($svc === 'caldav' && $k === 'url' && $s !== $o[$svc][$k] && db_table_exists($pdo, 'svk_caldav')) { $pdo->exec('DELETE FROM svk_caldav'); }
            $o[$svc][$k] = $s;
        }
    }
    $o['backup']['keep'] = max(1, min(30, (int) $o['backup']['keep']));
    $o['backup']['every_hours'] = max(1, min(720, (int) $o['backup']['every_hours']));
    $port = (int) $o['smtp']['port'];
    // les ports d’envoi habituels seulement (25, 465, 587, 2525) ; un port au hasard n’est permis que pour le faux serveur des tests
    $o['smtp']['port'] = in_array($port, [25, 465, 587, 2525], true) || (getenv('GENEALOGY_TEST') === '1' && $port > 1024 && $port <= 65535) ? $port : 587;
    $o['smtp']['per_hour'] = max(1, min(200, (int) $o['smtp']['per_hour']));
    svk_options_save($pdo, $o);
    return $o;
}

/** prêt ? (clé là, et les réglages indispensables) → [prêt, ce qui manque] */
function svk_ready(PDO $pdo, string $id, ?array $o = null): array
{
    $o ??= svk_options($pdo);
    $has = static fn(string $k) => svk_get_key($pdo, $k) !== null;
    $miss = [];
    switch ($id) {
        case 'geonames': case 'mapillary': if (!$has($id)) { $miss[] = 'key'; } break;
        case 'escriptorium': $e = $o['escriptorium']; if (!$has($id)) { $miss[] = 'key'; } if ($e['url'] === '') { $miss[] = 'url'; } if ($e['model'] === '') { $miss[] = 'model'; } break;
        case 'libretranslate': $l = $o['libretranslate']; if ($l['url'] === '') { $miss[] = 'url'; } elseif (!$has($id) && strtolower((string) parse_url($l['url'], PHP_URL_HOST)) === 'libretranslate.com') { $miss[] = 'key'; } break;
        case 'zotero': if (!$has($id)) { $miss[] = 'key'; } if ($o['zotero']['lib_id'] === '') { $miss[] = 'lib_id'; } break;
        case 'webdav': $b = $o['backup']; if (!$has('webdav')) { $miss[] = 'key'; } if ($b['url'] === '') { $miss[] = 'url'; } if ($b['user'] === '') { $miss[] = 'user'; } break;
        case 's3': $b = $o['backup']; if (!$has('s3')) { $miss[] = 'key'; } foreach (['s3_endpoint', 's3_bucket', 's3_access'] as $k) { if ($b[$k] === '') { $miss[] = $k; } } break;
        case 'backup': return svk_ready($pdo, $o['backup']['kind'] === 's3' ? 's3' : 'webdav', $o);
        case 'ntfy': if ($o['ntfy']['topic'] === '') { $miss[] = 'topic'; } if ($o['ntfy']['server'] === '') { $miss[] = 'server'; } break;
        case 'caldav': $c = $o['caldav']; if (!$has($id)) { $miss[] = 'key'; } if ($c['url'] === '') { $miss[] = 'url'; } if ($c['user'] === '') { $miss[] = 'user'; } break;
        case 'smtp': $s = $o['smtp']; if (!$has($id)) { $miss[] = 'key'; } foreach (['host', 'user', 'from'] as $k) { if ($s[$k] === '') { $miss[] = $k; } } break;
        default: $miss[] = 'unknown';
    }
    return [!$miss, $miss];
}

function svk_guest(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null);
}

/** GET svk_status : ce que la page montre (jamais une clé ; rien pour un invité) */
function svk_status(PDO $pdo): array
{
    if (svk_guest()) { return ['guest' => true, 'services' => []]; }
    $o = svk_options($pdo);
    $out = [];
    foreach (svk_registry() as $r) {
        [$ok, $miss] = svk_ready($pdo, $r['id'], $o);
        $out[] = $r + ['ready' => $ok, 'missing' => $miss, 'has_key' => svk_get_key($pdo, $r['id']) !== null];
    }
    return ['services' => $out, 'options' => $o, 'mes_cles' => svk_mes_cles_ready(), 'backup_secret' => svk_get_key($pdo, 'copie-chiffree') !== null];
}

/* ═════════ 🔒 vivants et fiches confidentielles ═════════ */

/** les personnes vivantes (ou probablement : statut inconnu, née il y a moins de 100 ans, sans décès) et confidentielles parmi $ids */
function svk_people_flags(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $living = []; $private = [];
    if (!$ids) { return ['living' => [], 'private' => []]; }
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    $in = implode(',', $ids);
    $sql = "SELECT p.id, COALESCE(p.living_status,'') AS st, " . ($hasPriv ? 'COALESCE(p.is_private,0)' : '0') . " AS priv,
        (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM')) AS b,
        EXISTS(SELECT 1 FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM')) AS d FROM persons p WHERE p.id IN ($in)";
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC) as $p) {
        if ((int) $p['priv'] === 1) { $private[] = (int) $p['id']; }
        $alive = $p['st'] === 'living' || ($p['st'] !== 'deceased' && !(int) $p['d'] && (int) $p['b'] > (int) date_ici('Y') - 100);
        if ($alive) { $living[] = (int) $p['id']; }
    }
    return ['living' => $living, 'private' => $private];
}

/** un document (média) peut-il partir ? null = oui, sinon la raison (la règle commune : lib/envoi_prive.php) */
function svk_media_check(PDO $pdo, int $mid, bool $allowLiving): ?string
{
    return match (envoi_media($pdo, $mid)) {
        'image' => i18n_t('Refusé : cette image est confidentielle ou masquée.'),
        'event' => i18n_t('Ce document est relié à un événement confidentiel : il ne part jamais.'),
        'private' => i18n_t('Ce document est relié à une fiche confidentielle : il ne part jamais.'),
        'living' => $allowLiving ? null : i18n_t('Ce document est relié à une personne vivante : rien ne part (case « personnes vivantes » de ce service décochée).'),
        default => null,
    };
}

/** un texte cite-t-il une personne vivante ou une fiche confidentielle (prénom et nom) ? null = il peut partir */
function svk_text_check(PDO $pdo, string $text, bool $allowLiving): ?string
{
    return match (envoi_texte($pdo, $text)) {
        'private' => i18n_t('Ce texte cite une fiche confidentielle : il ne part jamais.'),
        'living' => $allowLiving ? null : i18n_t('Ce texte cite une personne vivante : rien ne part (case « personnes vivantes » de ce service décochée).'),
        default => null,
    };
}

/* ═════════ 🌍 GeoNames ═════════ */

function svk_geonames_row(array $g): array
{
    $alt = [];
    foreach ((array) ($g['alternateNames'] ?? []) as $a) {
        if (!is_array($a) || ($a['lang'] ?? '') === 'link' || ($a['lang'] ?? '') === 'post' || ($a['lang'] ?? '') === 'iata' || ($a['lang'] ?? '') === 'icao' || ($a['lang'] ?? '') === 'wkdt') { continue; }
        $n = svk_txt($a['name'] ?? '', 120); if ($n === '' || $n === ($g['name'] ?? '')) { continue; }
        $alt[$n] = ['name' => $n, 'lang' => svk_txt($a['lang'] ?? '', 8), 'historic' => !empty($a['isHistoric'])];
    }
    $alt = array_values($alt);
    usort($alt, static fn($x, $y) => [(int) !$x['historic'], $x['name']] <=> [(int) !$y['historic'], $y['name']]);
    $id = (int) ($g['geonameId'] ?? 0);
    return ['id' => $id, 'name' => svk_txt($g['name'] ?? '', 160), 'lat' => round((float) ($g['lat'] ?? 0), 6), 'lon' => round((float) ($g['lng'] ?? 0), 6),
        'country' => svk_txt($g['countryName'] ?? '', 80), 'cc' => svk_txt($g['countryCode'] ?? '', 4), 'admin1' => svk_txt($g['adminName1'] ?? '', 120), 'admin2' => svk_txt($g['adminName2'] ?? '', 120),
        'kind' => svk_txt($g['fcodeName'] ?? ($g['fclName'] ?? ''), 80), 'population' => (int) ($g['population'] ?? 0), 'alt' => array_slice($alt, 0, 24),
        'source' => ['name' => 'GeoNames', 'url' => 'https://www.geonames.org/' . $id, 'licence' => 'CC BY 4.0', 'licence_url' => 'https://creativecommons.org/licenses/by/4.0/']];
}

function svk_geonames(PDO $pdo, array $d): array
{
    $user = svk_get_key($pdo, 'geonames');
    if ($user === null) { throw new LcndaBadInput(i18n_t('GeoNames est éteint : mets ton nom d’utilisateur dans « 🔑 Mes clés ».')); }
    $lang = function_exists('i18n_lang') ? substr(i18n_lang(), 0, 2) : 'fr';
    $lat = isset($d['lat']) && is_numeric($d['lat']) ? (float) $d['lat'] : null; $lon = isset($d['lon']) && is_numeric($d['lon']) ? (float) $d['lon'] : null;
    if ($lat !== null && $lon !== null && abs($lat) <= 90 && abs($lon) <= 180) {
        $q = ['lat' => $lat, 'lng' => $lon, 'style' => 'FULL', 'maxRows' => 1, 'lang' => $lang, 'username' => $user];
        $url = svk_base('https://secure.geonames.org/findNearbyPlaceNameJSON') . '?' . http_build_query($q);
    } else {
        $name = svk_txt($d['q'] ?? '', 160);
        if (mb_strlen($name) < 2) { throw new LcndaBadInput(i18n_t('Écris le nom du lieu.')); }
        $q = ['q' => $name, 'maxRows' => 10, 'style' => 'FULL', 'lang' => $lang, 'username' => $user, 'isNameRequired' => 'true'];
        if (!empty($d['country']) && preg_match('/^[A-Za-z]{2}$/', (string) $d['country'])) { $q['country'] = strtoupper((string) $d['country']); }
        $url = svk_base('https://secure.geonames.org/searchJSON') . '?' . http_build_query($q);
    }
    $j = svk_json(svk_http(['url' => $url, 'hosts' => ['secure.geonames.org'], 'max' => 2 * 1024 * 1024, 'timeout' => 15, 'headers' => ['Accept: application/json']]));
    if (isset($j['status'])) { // « limite atteinte », « utilisateur inconnu »… : le message du service, sans l'adresse
        $v = (int) ($j['status']['value'] ?? 0);
        throw new RuntimeException(in_array($v, [18, 19, 20], true) ? i18n_t('GeoNames : limite de recherches atteinte (1 000 par heure). Réessaie plus tard.') : ($v === 10 ? i18n_t('GeoNames refuse ce nom d’utilisateur : active « Free Web Services » dans ton compte.') : i18n_t('GeoNames : {m}', ['m' => svk_txt($j['status']['message'] ?? '', 160)])));
    }
    $rows = array_map('svk_geonames_row', array_filter((array) ($j['geonames'] ?? []), 'is_array'));
    return ['results' => array_slice($rows, 0, 10), 'sent' => $lat !== null && $lon !== null ? 'position' : 'name'];
}

/* ═════════ 📷 Mapillary ═════════ */

function svk_mapillary(PDO $pdo, array $d): array
{
    $tok = svk_get_key($pdo, 'mapillary');
    if ($tok === null) { throw new LcndaBadInput(i18n_t('Mapillary est éteint : mets ton jeton dans « 🔑 Mes clés ».')); }
    $lat = (float) ($d['lat'] ?? 0); $lon = (float) ($d['lon'] ?? 0);
    if (!is_numeric($d['lat'] ?? null) || !is_numeric($d['lon'] ?? null) || abs($lat) > 85 || abs($lon) > 180) { throw new LcndaBadInput(i18n_t('Ce lieu n’a pas de position.')); }
    $lat = round($lat, 5); $lon = round($lon, 5); // une position seulement, rien d'autre
    $found = [];
    foreach ([0.0006, 0.0025] as $dl) { // ~60 m, puis ~250 m
        $dlon = $dl / max(0.2, cos(deg2rad($lat)));
        $q = ['fields' => 'id,captured_at,creator,thumb_256_url,computed_geometry,geometry,compass_angle', 'bbox' => implode(',', [round($lon - $dlon, 6), round($lat - $dl, 6), round($lon + $dlon, 6), round($lat + $dl, 6)]), 'limit' => 12];
        $j = svk_json(svk_http(['url' => svk_base('https://graph.mapillary.com/images') . '?' . http_build_query($q), 'hosts' => ['graph.mapillary.com'], 'max' => 1024 * 1024, 'timeout' => 15,
            'headers' => ['Authorization: OAuth ' . $tok, 'Accept: application/json']]));
        $found = array_filter((array) ($j['data'] ?? []), 'is_array');
        if ($found) { break; }
    }
    $out = [];
    foreach (array_slice(array_values($found), 0, 8) as $im) {
        $id = preg_replace('/\D/', '', (string) ($im['id'] ?? '')) ?? ''; if ($id === '') { continue; }
        $g = $im['computed_geometry']['coordinates'] ?? ($im['geometry']['coordinates'] ?? null);
        $thumb = '';
        $tu = (string) ($im['thumb_256_url'] ?? '');
        if ($tu !== '' && (str_starts_with($tu, 'https://') || (svk_test_origin() !== '' && str_starts_with($tu, svk_test_origin() . '/')))) {
            try { // la vignette est lue par le serveur (la page ne contacte personne), vraie image, 400 Ko au plus
                $r = svk_http(['url' => $tu, 'max' => 400 * 1024, 'timeout' => 12, 'follow' => true, 'headers' => ['Accept: image/jpeg,image/webp,image/png']]);
                if ($r['code'] === 200 && ($info = @getimagesizefromstring($r['body'])) && in_array($info['mime'] ?? '', ['image/jpeg', 'image/png', 'image/webp'], true)) { $thumb = 'data:' . $info['mime'] . ';base64,' . base64_encode($r['body']); }
            } catch (Throwable $_) {}
        }
        $ts = (int) ($im['captured_at'] ?? 0);
        $user = svk_txt($im['creator']['username'] ?? '', 80);
        $out[] = ['id' => $id, 'thumb' => $thumb, 'date' => $ts ? gmdate('Y-m-d', (int) floor($ts / 1000)) : '', 'user' => $user,
            'lat' => is_array($g) ? round((float) ($g[1] ?? 0), 6) : null, 'lon' => is_array($g) ? round((float) ($g[0] ?? 0), 6) : null, 'angle' => isset($im['compass_angle']) ? round((float) $im['compass_angle']) : null,
            'url' => 'https://www.mapillary.com/app/?pKey=' . $id,
            'source' => ['name' => 'Mapillary' . ($user !== '' ? ', @' . $user : ''), 'licence' => 'CC BY-SA', 'licence_url' => 'https://help.mapillary.com/hc/en-us/articles/115001770409']];
    }
    return ['photos' => $out];
}

/* ═════════ 🌐 LibreTranslate ═════════ */

function svk_translate(PDO $pdo, array $d): array
{
    $o = svk_options($pdo)['libretranslate'];
    [$ok] = svk_ready($pdo, 'libretranslate');
    if (!$ok) { throw new LcndaBadInput(i18n_t('La traduction est éteinte : règle LibreTranslate dans « 🔌 Services avec ma clé ».')); }
    $base = svk_user_url($o['url'], (bool) $o['private_ok']); if ($base === '') { throw new LcndaBadInput(i18n_t('Adresse du serveur LibreTranslate refusée.')); }
    $host = strtolower((string) parse_url($base, PHP_URL_HOST));
    $base = $host === 'libretranslate.com' ? svk_base($base) : $base;
    $key = svk_get_key($pdo, 'libretranslate');
    if (($d['what'] ?? '') === 'languages') {
        $j = svk_json(svk_http(['url' => $base . '/languages', 'hosts' => [$host], 'private_ok' => $o['private_ok'], 'max' => 512 * 1024, 'timeout' => 15, 'headers' => ['Accept: application/json']]));
        return ['languages' => array_values(array_map(static fn($l) => ['code' => svk_txt($l['code'] ?? '', 12), 'name' => svk_txt($l['name'] ?? '', 60)], array_filter($j, 'is_array')))];
    }
    $text = (string) ($d['text'] ?? '');
    if (trim($text) === '') { throw new LcndaBadInput(i18n_t('Rien à traduire.')); }
    if (mb_strlen($text) > 20000) { throw new LcndaBadInput(i18n_t('Texte trop long (20 000 signes au plus) : traduis-le en morceaux.')); }
    $allow = (bool) $o['allow_living'];
    if (($mid = (int) ($d['media_id'] ?? 0)) > 0 && ($why = svk_media_check($pdo, $mid, $allow)) !== null) { throw new LcndaBadInput($why); }
    if (($why = svk_text_check($pdo, $text, $allow)) !== null) { throw new LcndaBadInput($why); }
    $src = preg_match('/^[a-z]{2,3}(-[A-Za-z]{2,4})?$|^auto$/', (string) ($d['source'] ?? 'auto')) ? (string) ($d['source'] ?? 'auto') : 'auto';
    $tgt = preg_match('/^[a-z]{2,3}(-[A-Za-z]{2,4})?$/', (string) ($d['target'] ?? '')) ? (string) $d['target'] : (function_exists('i18n_lang') ? substr(i18n_lang(), 0, 2) : 'fr');
    $body = ['q' => $text, 'source' => $src, 'target' => $tgt, 'format' => 'text'] + ($key !== null ? ['api_key' => $key] : []);
    $r = svk_http(['method' => 'POST', 'url' => $base . '/translate', 'hosts' => [$host], 'private_ok' => $o['private_ok'], 'max' => 2 * 1024 * 1024, 'timeout' => 60,
        'headers' => ['Content-Type: application/json', 'Accept: application/json'], 'body' => json_encode($body, JSON_UNESCAPED_UNICODE)]);
    if ($r['code'] === 400 || $r['code'] === 403) { $e = json_decode($r['body'], true); throw new RuntimeException(i18n_t('LibreTranslate : {m}', ['m' => svk_txt(is_array($e) ? ($e['error'] ?? '') : '', 200) ?: svk_http_error($r['code'])])); }
    $j = svk_json($r);
    return ['text' => svk_txt($j['translatedText'] ?? '', 40000), 'detected' => svk_txt($j['detectedLanguage']['language'] ?? '', 12), 'target' => $tgt,
        'source' => ['name' => 'LibreTranslate (' . $host . ')', 'url' => 'https://' . $host, 'licence' => 'AGPL-3.0', 'licence_url' => 'https://github.com/LibreTranslate/LibreTranslate']];
}

/* ═════════ 📚 Zotero ═════════ */

/* Zotero peut demander une pause (« Backoff » ou « Retry-After ») : rien ne repart avant, même après avoir fermé l'app. */
function svk_zotero_file(): string { return SHARED_DATA_DIR . '/zotero-pause.json'; }
function svk_zotero_memo(): array { $j = json_decode((string) @file_get_contents(svk_zotero_file()), true); return is_array($j) ? $j : []; }
function svk_zotero_memo_save(array $m): void
{
    if (!is_dir(SHARED_DATA_DIR)) { @mkdir(SHARED_DATA_DIR, 0700, true); }
    @file_put_contents(svk_zotero_file(), (string) json_encode($m), LOCK_EX);
}
/** combien de secondes de pause il reste */
function svk_zotero_wait(): int { return max(0, (int) (svk_zotero_memo()['until'] ?? 0) - time()); }
/** une demande à Zotero : jamais pendant une pause ; la pause demandée par la réponse est retenue en entier */
function svk_zotero_http(array $o, bool $sending = false): array
{
    $say = static fn(int $s): string => $sending ? i18n_t('Zotero demande de faire une pause : relance l’envoi dans {s} secondes.', ['s' => (string) $s]) : i18n_t('Zotero demande de faire une pause : relance la relecture dans {s} secondes.', ['s' => (string) $s]);
    if (($left = svk_zotero_wait()) > 0) { throw new RuntimeException($say($left)); }
    $r = svk_http($o);
    $s = max((int) ($r['headers']['backoff'] ?? 0), $r['code'] === 429 || $r['code'] === 503 ? (int) ($r['headers']['retry-after'] ?? 0) : 0);
    if ($r['code'] === 429 && $s < 1) { $s = 60; } // « trop de demandes » sans durée : une minute
    if ($s > 0) { svk_zotero_memo_save(['until' => time() + min($s, 86400)] + svk_zotero_memo()); }
    if ($r['code'] === 429) { throw new RuntimeException($say($s)); }
    return $r;
}

function svk_zotero_pull(PDO $pdo, array $d): array
{
    $key = svk_get_key($pdo, 'zotero'); $o = svk_options($pdo)['zotero'];
    if ($key === null || $o['lib_id'] === '') { throw new LcndaBadInput(i18n_t('Zotero est éteint : mets ta clé dans « 🔑 Mes clés » et ton numéro d’utilisateur dans les réglages du service.')); }
    $project = (int) ($d['project_id'] ?? 0); if ($project <= 0) { throw new LcndaBadInput(i18n_t('Ouvre d’abord un projet de l’Atelier de recherche.')); }
    require_once __DIR__ . '/atelier.php';
    // après une pause, la relecture reprend où elle s'était arrêtée (les plus anciennes références d'abord : l'ordre ne bouge pas)
    $where = $o['library'] . '/' . $o['lib_id'] . '/' . $project;
    $all = []; $start = (int) (svk_zotero_memo()['resume'][$where] ?? 0); $total = null; $pause = 0;
    for ($page = 0; $page < 50; $page++) {
        $url = svk_base('https://api.zotero.org/' . ($o['library'] === 'group' ? 'groups' : 'users') . '/' . $o['lib_id'] . '/items/top') . '?' . http_build_query(['format' => 'csljson', 'limit' => 100, 'start' => $start, 'sort' => 'dateAdded', 'direction' => 'asc']);
        $r = svk_zotero_http(['url' => $url, 'hosts' => ['api.zotero.org'], 'max' => 8 * 1024 * 1024, 'timeout' => 30, 'headers' => ['Zotero-API-Version: 3', 'Zotero-API-Key: ' . $key, 'Accept: application/json']]);
        $j = svk_json($r);
        $items = isset($j['items']) && is_array($j['items']) ? $j['items'] : (array_is_list($j) ? $j : []);
        $total ??= (int) ($r['headers']['total-results'] ?? count($items));
        foreach ($items as $it) { if (is_array($it)) { $all[] = $it; } }
        $start += 100;
        if (!$items || $start >= $total || count($all) >= 5000) { break; }
        if (($s = svk_zotero_wait()) > 5) { $pause = $s; break; } // jamais de longue attente ici : on s'arrête et on dit quand relancer
        if ($s > 0) { sleep($s); } // courte : attendue en entier
    }
    $memo = svk_zotero_memo(); unset($memo['resume'][$where]); if ($pause) { $memo['resume'][$where] = $start; }
    svk_zotero_memo_save($memo);
    $seenAll = json_decode((string) ($pdo->query("SELECT value FROM app_settings WHERE key='" . SVK_ZOTERO_KEY . "'")->fetchColumn() ?: ''), true);
    $seenAll = is_array($seenAll) ? $seenAll : [];
    $seen = array_flip((array) ($seenAll[(string) $project] ?? []));
    $new = []; $newIds = [];
    foreach ($all as $it) {
        $id = svk_txt($it['id'] ?? '', 80); if ($id === '' || isset($seen[$id])) { continue; }
        $new[] = $it; $newIds[] = $id;
    }
    $res = ['count' => 0];
    if ($new) { $res = atelier_import($pdo, ['text' => json_encode($new, JSON_UNESCAPED_UNICODE), 'project_id' => $project, 'folder_id' => (int) ($d['folder_id'] ?? 0)]); }
    $seenAll[(string) $project] = array_values(array_slice(array_merge(array_keys($seen), $newIds), -20000));
    $pdo->prepare('INSERT INTO app_settings(key, value, updated_at) VALUES(?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=CURRENT_TIMESTAMP')->execute([SVK_ZOTERO_KEY, json_encode($seenAll)]);
    return ['read' => count($all), 'added' => (int) ($res['count'] ?? 0), 'already' => count($all) - count($new),
        'pause' => $pause, 'pause_text' => $pause ? i18n_t('Zotero demande de faire une pause : relance la relecture dans {s} secondes.', ['s' => (string) $pause]) : '',
        'source' => ['name' => 'Zotero', 'url' => 'https://www.zotero.org/', 'licence' => 'conditions du service', 'licence_url' => 'https://www.zotero.org/support/terms/terms_of_service']];
}

/* ═════════ ✍️ eScriptorium ═════════ */

function svk_escr_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS svk_escr_jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, media_id INTEGER NOT NULL, doc INTEGER NOT NULL, part INTEGER NOT NULL,
        transcription INTEGER NOT NULL DEFAULT 0, stage TEXT NOT NULL DEFAULT 'seg', created_at INTEGER NOT NULL DEFAULT 0, error TEXT NOT NULL DEFAULT '')");
}

function svk_escr_cfg(PDO $pdo): array
{
    $o = svk_options($pdo)['escriptorium'];
    [$ok] = svk_ready($pdo, 'escriptorium');
    if (!$ok) { throw new LcndaBadInput(i18n_t('eScriptorium est éteint : règle l’adresse du serveur, le modèle et le jeton.')); }
    $base = svk_user_url($o['url'], (bool) $o['private_ok']); if ($base === '') { throw new LcndaBadInput(i18n_t('Adresse du serveur eScriptorium refusée.')); }
    return $o + ['base' => rtrim($base, '/'), 'host' => strtolower((string) parse_url($base, PHP_URL_HOST)), 'token' => (string) svk_get_key($pdo, 'escriptorium')];
}

function svk_escr_req(array $c, string $method, string $path, mixed $body = null, bool $json = true): array
{
    $url = str_starts_with($path, 'http') ? $path : $c['base'] . '/api/' . ltrim($path, '/');
    if (str_starts_with($path, 'http') && strtolower((string) parse_url($path, PHP_URL_HOST)) !== $c['host'] && !(svk_test_origin() !== '' && str_starts_with($path, svk_test_origin()))) { throw new RuntimeException(i18n_t('Réponse inattendue du service.')); }
    $h = ['Authorization: Token ' . $c['token'], 'Accept: application/json'];
    if ($json && $body !== null) { $h[] = 'Content-Type: application/json'; $body = json_encode($body); }
    $r = svk_http(['method' => $method, 'url' => $url, 'hosts' => [$c['host']], 'private_ok' => $c['private_ok'], 'max' => 8 * 1024 * 1024, 'timeout' => 120, 'headers' => $h, 'body' => $body]);
    if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(svk_http_error($r['code'])); }
    $j = json_decode($r['body'], true);
    if (!is_array($j) && ($method === 'GET' || trim($r['body']) !== '')) { throw new RuntimeException(i18n_t('Réponse illisible du service.')); }
    return is_array($j) ? $j : [];
}

function svk_escr_send(PDO $pdo, array $d): array
{
    $c = svk_escr_cfg($pdo);
    $mid = (int) ($d['media_id'] ?? 0);
    $m = $pdo->prepare("SELECT id, filename, media_type FROM media WHERE id=?"); $m->execute([$mid]); $m = $m->fetch(PDO::FETCH_ASSOC);
    if (!$m || strtolower((string) $m['media_type']) !== 'image' || (string) $m['filename'] === '') { throw new LcndaBadInput(i18n_t('Choisis d’abord l’image de l’acte.')); }
    if (($why = svk_media_check($pdo, $mid, (bool) $c['allow_living'])) !== null) { throw new LcndaBadInput($why); }
    $root = realpath(MEDIA_DIR); $file = realpath(MEDIA_DIR . '/' . $m['filename']);
    if (!$root || !$file || !str_starts_with($file, $root . DIRECTORY_SEPARATOR) || !is_file($file)) { throw new LcndaBadInput(i18n_t('Image introuvable.')); }
    if (filesize($file) > 40 * 1024 * 1024) { throw new LcndaBadInput(i18n_t('Image trop grosse (40 Mo au plus).')); }
    $mime = (string) (@getimagesize($file)['mime'] ?? ''); if (!in_array($mime, ['image/jpeg', 'image/png', 'image/tiff', 'image/webp'], true)) { throw new LcndaBadInput(i18n_t('Format d’image non pris par eScriptorium (JPEG, PNG, TIFF).')); }
    // le nom du document ne dit rien de la famille : « LCNDA, document n° … »
    $doc = svk_escr_req($c, 'POST', 'documents/', array_filter(['name' => 'LCNDA ' . date_ici('Y-m-d') . ' #' . $mid, 'main_script' => $c['script'] ?: 'Latin', 'read_direction' => 'ltr', 'project' => $c['project'] !== '' ? (int) $c['project'] : null], static fn($v) => $v !== null));
    $docId = (int) ($doc['pk'] ?? 0); if (!$docId) { throw new RuntimeException(i18n_t('eScriptorium n’a pas créé le document.')); }
    $ext = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/tiff' => 'tif', 'image/webp' => 'webp'][$mime];
    $part = svk_escr_req($c, 'POST', "documents/{$docId}/parts/", ['image' => new CURLFile($file, $mime, 'page-' . $mid . '.' . $ext)], false);
    $partId = (int) ($part['pk'] ?? 0); if (!$partId) { throw new RuntimeException(i18n_t('eScriptorium n’a pas pris l’image.')); }
    $tr = svk_escr_req($c, 'POST', "documents/{$docId}/transcriptions/", ['name' => 'LCNDA']);
    svk_escr_req($c, 'POST', "documents/{$docId}/segment/", ['parts' => [$partId], 'steps' => 'both']);
    svk_escr_ensure($pdo);
    $pdo->prepare('INSERT INTO svk_escr_jobs(media_id, doc, part, transcription, stage, created_at) VALUES(?,?,?,?,?,?)')->execute([$mid, $docId, $partId, (int) ($tr['pk'] ?? 0), 'seg', time()]);
    return ['job' => (int) $pdo->lastInsertId(), 'stage' => 'seg'];
}

/** une boîte (x, y, l, h) autour d'un polygone [[x,y]…] */
function svk_escr_box(mixed $pts): ?array
{
    if (!is_array($pts) || !$pts) { return null; }
    $xs = []; $ys = [];
    foreach ($pts as $p) { if (is_array($p) && isset($p[0], $p[1]) && is_numeric($p[0]) && is_numeric($p[1])) { $xs[] = (float) $p[0]; $ys[] = (float) $p[1]; } }
    if (!$xs) { return null; }
    $h = max($ys) - min($ys);
    return ['x' => (int) round(min($xs)), 'y' => (int) round(min($ys) - ($h < 4 ? 30 : 0)), 'w' => (int) round(max($xs) - min($xs)), 'h' => (int) round(max($h, 30))];
}

function svk_escr_list(array $c, string $path, int $maxPages = 20): array
{
    $out = []; $next = $path;
    for ($i = 0; $i < $maxPages && $next; $i++) {
        $j = svk_escr_req($c, 'GET', $next);
        foreach ((array) ($j['results'] ?? (array_is_list($j) ? $j : [])) as $r) { if (is_array($r)) { $out[] = $r; } }
        $next = is_string($j['next'] ?? null) && $j['next'] !== '' ? $j['next'] : null;
    }
    return $out;
}

function svk_escr_poll(PDO $pdo, array $d): array
{
    if (!db_table_exists($pdo, 'svk_escr_jobs')) { throw new LcndaBadInput(i18n_t('Lecture introuvable.')); }
    $q = $pdo->prepare('SELECT * FROM svk_escr_jobs WHERE id=?'); $q->execute([(int) ($d['job'] ?? 0)]); $job = $q->fetch(PDO::FETCH_ASSOC); $q->closeCursor();
    if (!$job) { throw new LcndaBadInput(i18n_t('Lecture introuvable.')); }
    if (time() - (int) $job['created_at'] > 3600) { return ['stage' => 'late', 'error' => i18n_t('Le serveur n’a pas fini après une heure : regarde sur eScriptorium.')]; }
    $c = svk_escr_cfg($pdo); $doc = (int) $job['doc']; $part = (int) $job['part'];
    $lines = svk_escr_list($c, "documents/{$doc}/parts/{$part}/lines/");
    if ($job['stage'] === 'seg') {
        if (!$lines) { return ['stage' => 'seg']; }
        svk_escr_req($c, 'POST', "documents/{$doc}/transcribe/", ['parts' => [$part], 'model' => (int) $c['model'], 'transcription' => (int) $job['transcription']]);
        $pdo->prepare("UPDATE svk_escr_jobs SET stage='tr' WHERE id=?")->execute([(int) $job['id']]);
        return ['stage' => 'tr', 'lines' => count($lines)];
    }
    $trs = svk_escr_list($c, "documents/{$doc}/parts/{$part}/transcriptions/?transcription=" . (int) $job['transcription']);
    $byLine = [];
    foreach ($trs as $t) { $byLine[(int) ($t['line'] ?? 0)] = svk_txt($t['content'] ?? '', 2000); }
    if (count($byLine) < count($lines)) { return ['stage' => 'tr', 'lines' => count($lines), 'done' => count($byLine)]; }
    usort($lines, static fn($a, $b) => (int) ($a['order'] ?? 0) <=> (int) ($b['order'] ?? 0));
    $out = [];
    foreach ($lines as $l) { $out[] = ['text' => $byLine[(int) ($l['pk'] ?? 0)] ?? '', 'box' => svk_escr_box($l['mask'] ?? null) ?? svk_escr_box($l['baseline'] ?? null)]; }
    $pdo->prepare("UPDATE svk_escr_jobs SET stage='done' WHERE id=?")->execute([(int) $job['id']]);
    return ['stage' => 'done', 'media_id' => (int) $job['media_id'], 'lines' => $out,
        'source' => ['name' => 'eScriptorium (' . $c['host'] . ')', 'url' => $c['base'] . '/document/' . $doc . '/part/' . $part . '/edit/', 'licence' => 'MIT (logiciel)', 'licence_url' => 'https://gitlab.com/scripta/escriptorium/-/blob/develop/LICENSE']];
}

/* ═════════ 🧪 Tester la clé ═════════ */

function svk_test(PDO $pdo, string $id): array
{
    [$ok, $miss] = svk_ready($pdo, $id);
    if (!$ok) { return ['ok' => false, 'missing' => $miss, 'message' => i18n_t('Il manque : {m}.', ['m' => implode(', ', $miss)])]; }
    $o = svk_options($pdo);
    try {
        switch ($id) {
            case 'geonames': $r = svk_geonames($pdo, ['q' => 'Paris']); return ['ok' => (bool) $r['results'], 'message' => i18n_t('GeoNames répond.')];
            case 'mapillary': svk_mapillary($pdo, ['lat' => 48.8583, 'lon' => 2.2945]); return ['ok' => true, 'message' => i18n_t('Mapillary répond.')];
            case 'libretranslate': $r = svk_translate($pdo, ['what' => 'languages']); return ['ok' => (bool) $r['languages'], 'message' => i18n_t('{n} langues proposées.', ['n' => (string) count($r['languages'])])];
            case 'zotero':
                $url = svk_base('https://api.zotero.org/keys/current');
                $r = svk_zotero_http(['url' => $url, 'hosts' => ['api.zotero.org'], 'headers' => ['Zotero-API-Version: 3', 'Zotero-API-Key: ' . (string) svk_get_key($pdo, 'zotero')], 'max' => 64 * 1024]);
                svk_json($r); return ['ok' => true, 'message' => i18n_t('Zotero accepte la clé.')];
            case 'escriptorium': $c = svk_escr_cfg($pdo); $m = svk_escr_list($c, 'models/', 3);
                return ['ok' => true, 'message' => i18n_t('Serveur joint : {n} modèles visibles.', ['n' => (string) count($m)]), 'models' => array_map(static fn($x) => ['pk' => (int) ($x['pk'] ?? 0), 'name' => svk_txt($x['name'] ?? '', 120), 'job' => svk_txt($x['job'] ?? '', 40)], $m)];
            default: return svk_test_b($pdo, $id, $o);
        }
    } catch (Throwable $e) {
        return ['ok' => false, 'message' => $e instanceof RuntimeException ? $e->getMessage() : i18n_t('Échec du test.')];
    }
}

/* ═════════ l'aiguillage ═════════ */

function svk_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'svk_status') { json_response(svk_status($pdo)); }
        if (!$isWrite || $action !== 'svk_write') { json_response(['error' => 'Action inconnue.'], 400); }
        if (svk_guest()) { json_response(['error' => i18n_t('Invités et mode consultation : aucun service en ligne.')], 423); }
        $op = scalar_text($payload['op'] ?? '', 'op');
        json_response(match ($op) {
            'save' => ['ok' => true, 'options' => svk_options_patch($pdo, is_array($payload['options'] ?? null) ? $payload['options'] : [])] + svk_status($pdo),
            'test' => svk_test($pdo, scalar_text($payload['id'] ?? '', 'id')),
            'geonames' => svk_geonames($pdo, $payload),
            'mapillary' => svk_mapillary($pdo, $payload),
            'translate' => svk_translate($pdo, $payload),
            'zotero_pull' => svk_zotero_pull($pdo, $payload),
            'escr_send' => svk_escr_send($pdo, $payload),
            'escr_poll' => svk_escr_poll($pdo, $payload),
            default => svk_dispatch_b($pdo, $op, $payload),
        });
    } catch (LcndaBadInput $e) {
        json_response(['error' => $e->getMessage()], 422);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 502);
    }
}
