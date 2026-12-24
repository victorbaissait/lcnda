<?php
declare(strict_types=1);

/**
 * Routeur du serveur PHP intégré :  php -S 127.0.0.1:8080 -t . router.php
 *
 *  - sert /media/... depuis MEDIA_DIR (même s'il est hors du dossier de l'app), avec lecture
 *    partielle (Range, indispensable pour avancer dans une vidéo ou un audio) et cache ETag ;
 *  - interdit l'accès web aux dossiers et fichiers sensibles (bases SQLite, code, config…) ;
 *  - laisse PHP servir normalement le reste (index.php, api.php, upload.php, assets/…).
 */
require_once __DIR__ . '/lib/paths.php';

function router_deny(int $status = 404): bool
{
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    echo $status === 404 ? 'Introuvable' : 'Refusé';
    return true;
}

function router_serve_media(string $relative, bool $noStore = false): bool
{
    $root = realpath(MEDIA_DIR);
    $file = $root !== false ? realpath($root . '/' . $relative) : false;
    if ($root === false || $file === false || !is_file($file) || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)) {
        return router_deny(404);
    }

    $types = [
        'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp',
        'gif' => 'image/gif', 'avif' => 'image/avif', 'tif' => 'image/tiff', 'tiff' => 'image/tiff', 'bmp' => 'image/bmp', 'heic' => 'image/heic',
        'pdf' => 'application/pdf',
        'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4', 'wav' => 'audio/wav', 'ogg' => 'audio/ogg',
        'aif' => 'audio/aiff', 'aiff' => 'audio/aiff', 'aifc' => 'audio/aiff',
        'mp4' => 'video/mp4', 'mov' => 'video/quicktime', 'webm' => 'video/webm',
    ];
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    // 📊 un tableur (lib/tableurs.php) : toujours en téléchargement (attachment, nosniff), jamais affiché ni exécuté ;
    // un CSV est servi avec une apostrophe devant les cellules qui seraient calculées (= + - @…), le fichier gardé n'est pas touché
    if (in_array($ext, ['xlsx', 'ods', 'csv'], true)) {
        require_once __DIR__ . '/lib/tableurs.php';
        header($noStore ? 'Cache-Control: no-store, private' : 'Cache-Control: private, no-cache');
        if ($ext !== 'csv') {
            tableur_serve_headers($ext, basename($file));
            header('Content-Length: ' . (int) filesize($file));
            if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') { while (ob_get_level() > 0) { ob_end_clean(); } readfile($file); }
            return true;
        }
        $raw = (string) file_get_contents($file);
        $body = tableur_csv_neutralize($raw);
        tableur_serve_headers('csv', basename($file), tableur_csv_encoding($raw));
        header('Content-Length: ' . strlen($body));
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') { while (ob_get_level() > 0) { ob_end_clean(); } echo $body; }
        return true;
    }
    // Type inconnu (ex. svg) : téléchargement brut, jamais interprété par le navigateur.
    $type = $types[$ext] ?? 'application/octet-stream';

    clearstatcache(true, $file);
    $size = (int) filesize($file);
    $mtime = (int) filemtime($file);
    $etag = '"' . dechex($mtime) . '-' . dechex($size) . '"';

    header('Content-Type: ' . $type);
    header('X-Content-Type-Options: nosniff');
    header('Accept-Ranges: bytes');
    // Les images peuvent être pivotées « sur place » : on fait revalider à chaque fois (304 si inchangé).
    header($noStore ? 'Cache-Control: no-store, private' : 'Cache-Control: private, no-cache'); // 🔐 généalogie protégée : rien dans le cache du navigateur
    header('ETag: ' . $etag);
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');

    $ifNoneMatch = trim((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
    if (!$noStore && $ifNoneMatch !== '' && $ifNoneMatch === $etag) {
        http_response_code(304);
        return true;
    }

    $start = 0;
    $end = max(0, $size - 1);
    $status = 200;
    $range = trim((string) ($_SERVER['HTTP_RANGE'] ?? ''));
    if ($size > 0 && $range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', $range, $m) && ($m[1] !== '' || $m[2] !== '')) {
        if ($m[1] === '') {
            $start = max(0, $size - (int) $m[2]);
        } else {
            $start = (int) $m[1];
            if ($m[2] !== '') {
                $end = min((int) $m[2], $size - 1);
            }
        }
        if ($start >= $size || $start > $end) {
            http_response_code(416);
            header('Content-Range: bytes */' . $size);
            return true;
        }
        $status = 206;
        header('Content-Range: bytes ' . $start . '-' . $end . '/' . $size);
    }

    http_response_code($status);
    $length = $size > 0 ? $end - $start + 1 : 0;
    header('Content-Length: ' . $length);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD' || $length === 0) {
        return true;
    }

    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    $handle = fopen($file, 'rb');
    if ($handle === false) {
        return true;
    }
    fseek($handle, $start);
    $remaining = $length;
    while ($remaining > 0 && !feof($handle) && !connection_aborted()) {
        $chunk = fread($handle, min(65536, $remaining));
        if ($chunk === false || $chunk === '') {
            break;
        }
        echo $chunk;
        $remaining -= strlen($chunk);
    }
    fclose($handle);
    return true;
}

/** Un .js / .css de l'app avec ses validateurs (ETag, Last-Modified) ; false : rien trouvé, PHP le sert (ou répond 404) comme avant. */
function router_serve_static(string $path, string $ext): bool
{
    $root = realpath(__DIR__);
    $file = $root !== false ? realpath($root . $path) : false;
    if ($root === false || $file === false || !is_file($file) || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)) {
        return false;
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method !== 'GET' && $method !== 'HEAD') {
        return false;
    }
    clearstatcache(true, $file);
    $size = (int) filesize($file);
    $mtime = (int) filemtime($file);
    $etag = '"' . dechex($mtime) . '-' . dechex($size) . '"';
    header_remove('X-Powered-By');
    header('Content-Type: ' . ($ext === 'css' ? 'text/css; charset=UTF-8' : 'text/javascript; charset=UTF-8'));
    header('X-Content-Type-Options: nosniff');
    // ⚡ Un fichier demandé avec son numéro (?v=…) ne change jamais sous ce numéro : la fenêtre le garde sans redemander
    // (≈ 1 100 questions au serveur en moins à chaque ouverture). Sans numéro : on revérifie à chaque fois, comme avant.
    $versioned = preg_match('/(?:^|&)v=[^&]+/', (string) ($_SERVER['QUERY_STRING'] ?? '')) === 1;
    header($versioned ? 'Cache-Control: private, max-age=31536000, immutable' : 'Cache-Control: no-cache');
    header('ETag: ' . $etag);
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
    $inm = trim((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''));
    $ims = (string) ($_SERVER['HTTP_IF_MODIFIED_SINCE'] ?? '');
    if (($inm !== '' && in_array($etag, array_map('trim', explode(',', $inm)), true))
        || ($inm === '' && $ims !== '' && ($t = strtotime($ims)) !== false && $t >= $mtime)) {
        http_response_code(304);
        return true;
    }
    header('Content-Length: ' . $size);
    if ($method === 'HEAD') {
        return true;
    }
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    readfile($file);
    return true;
}

$path = rawurldecode((string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH));
if ($path === '' || str_contains($path, "\0") || str_contains($path, '..') || str_contains($path, '\\')) {
    return router_deny(400);
}
// Une page de l'app s'appelle par son seul nom : « /api.php/autre-chose » n'existe pas (PHP l'ouvrirait quand même).
if (preg_match('#\.php/#i', $path)) {
    return router_deny(404);
}

// Noms d'hôte locaux seulement (protection contre le « DNS rebinding », voir lib/host_guard.php).
require_once __DIR__ . '/lib/host_guard.php';
if (!lcnda_host_guard()) {
    return true;
}

// Application de bureau : Electron fournit un secret (variable d'environnement) et l'ajoute à chaque requête
// de sa fenêtre. Sans lui, aucune page, aucune API, aucun média n'est servi : un autre programme ou une
// page web ouverte dans un navigateur ne peut pas interroger la base locale.
// Seule exception : l'aperçu en direct d'un site (Mon site web → « Ouvrir dans… » Safari, Firefox…), avec un jeton qui existe
// (lib/website_php.php) ; il ne montre que cette page du site, comme website_preview, dans une origine isolée.
$appSecret = getenv('GENEALOGY_APP_SECRET');
$liveToken = is_string($_GET['token'] ?? null) ? $_GET['token'] : '';
$liveOk = $path === '/api.php' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET' && in_array($_GET['action'] ?? '', ['website_live', 'website_live_rev'], true)
    && preg_match('/^[a-f0-9]{32}$/', $liveToken) && is_file(DATA_DIR . '/cache/site-live/' . $liveToken . '.json');
// Seconde exception : 🔗 le lien avec une app d’IA de cet ordinateur (éteint au départ), UNE seule adresse, et seulement si la demande est
// signée avec le jeton montré une seule fois (lib/trouvailles_porte.php) ; sans signature valable, même refus que pour tout le reste.
$lienOk = false;
if ($path === '/lien-ia.php' && isset($_SERVER['HTTP_X_LCNDA_LIEN'])) {
    require_once __DIR__ . '/lib/trouvailles_porte.php';
    $lienOk = trvl_signed() !== '';
}
if (is_string($appSecret) && $appSecret !== '' && !$liveOk && !$lienOk) {
    $givenSecret = (string) ($_SERVER['HTTP_X_CARNET_SECRET'] ?? '');
    if (!hash_equals($appSecret, $givenSecret)) {
        return router_deny(403);
    }
}
// 🖧 Plusieurs ordinateurs (lib/reseau_local.php) : un appareil invité, vérifié par la porte du wifi (electron/lan-gate.js), est
// en lecture seule et ne touche à rien de ce qui est réservé à l'ordinateur principal ; le registre note les gestes de la porte.
require_once __DIR__ . '/lib/reseau_local.php';
if ($path === '/api.php' && ($_GET['action'] ?? '') === 'lan_note') {
    return lan_note_route();
}
if (lan_guest_route($path)) {
    return true;
}
if ($path === '/__health') {
    header('Content-Type: text/plain; charset=utf-8');
    echo 'ok';
    return true;
}

if (str_starts_with($path, '/media/')) {
    // 🔐 généalogie protégée par un mot de passe : aucun média tant que la séance ne l'a pas ouverte (lib/verrou.php)
    require_once __DIR__ . '/lib/verrou.php';
    if (glock_request_blocked()) {
        header('X-LCNDA-Glock: 1');
        header('Cache-Control: no-store');
        return router_deny(423);
    }
    // 🔒 🙈 le carré neutre d'une image masquée ; ni fichier confidentiel ni image masquée en consultation ni pour un invité (lib/visibilite.php)
    require_once __DIR__ . '/lib/visibilite.php';
    if (vis_router_media(substr($path, 7))) {
        return true;
    }
    return router_serve_media(substr($path, 7), glock_info()['locked']);
}

$segments = array_values(array_filter(explode('/', $path), static fn($s) => $s !== ''));
$first = $segments[0] ?? '';
$blocked = ['data', 'lib', 'config', 'scripts', 'models', 'tests', 'vendor', 'node_modules', 'backups', 'media', 'electron', 'build', 'dist'];
foreach ($segments as $segment) {
    if (str_starts_with($segment, '.')) {
        return router_deny(404);
    }
}
if (in_array(strtolower($first), $blocked, true)) {
    return router_deny(404);
}

// 📦 grands packs installés à la demande (lib/grands_packs.php) : assets/data/tk-…, tl-… que l'app ne livre pas
if (str_starts_with($path, '/assets/data/t')) {
    require_once __DIR__ . '/lib/grands_packs_route.php';
    if (gp_route_serve($path)) {
        return true;
    }
}
// 🗂 données mises à jour depuis Réglages → Données installées (lib/donnees_maj.php) : la version téléchargée, si elle existe
if (str_starts_with($path, '/assets/data/')) {
    require_once __DIR__ . '/lib/donnees_maj_route.php';
    if (dmaj_route_serve($path)) {
        return true;
    }
}

$ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
if ($ext === '') {
    return $path === '/' || $first === 'assets' ? false : router_deny(404); // « / » → index.php ; les licences livrées avec l'app n'ont pas d'extension
}
if ($ext === 'php') {
    return count($segments) === 1 ? false : router_deny(404); // seuls les scripts à la racine sont des pages
}
$anywhere = ['css', 'js', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif', 'ico', 'woff', 'woff2', 'ttf', 'otf'];
$assetsOnly = ['json', 'geojson', 'wasm', 'map', 'mjs', 'webmanifest', 'bin', 'gz']; // bin : carte terre / mer des trajets en bateau ; gz : fonds de carte des communes (assets/data/geo)
if (in_array($ext, $anywhere, true) || (in_array($ext, $assetsOnly, true) && $first === 'assets')) {
    // ⏱ scripts et feuilles de style (≈ 35 Mo à chaque ouverture) : servis ici avec ETag / Last-Modified, pour que le navigateur les
    // garde et ne les redemande que pour vérifier (304), avec le code JavaScript déjà compilé (docs/perf-chargement.md). Revérifiés à
    // chaque ouverture (no-cache) : un fichier modifié sans changer de ?v= est quand même repris. Le reste : PHP comme avant.
    if (($ext === 'js' || $ext === 'css') && router_serve_static($path, $ext)) {
        return true;
    }
    return false; // fichier statique servi par PHP (404 automatique s'il n'existe pas)
}
return router_deny(404);
