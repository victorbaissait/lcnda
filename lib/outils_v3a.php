<?php
declare(strict_types=1);

/**
 * 🧰 Outils v3a, côté serveur (assets/js/heritage-montage-v3a.js, heritage-anim-v3a.js) :
 *   GET  api.php?action=outils_v3a&op=proxy_list&srcs=["media/…"]  → les aperçus légers déjà faits (et si ffmpeg est là)
 *   GET  api.php?action=outils_v3a&op=proxy&src=media/…              → l'aperçu léger d'une vidéo (lecture partielle « Range »)
 *   GET  api.php?action=outils_v3a&op=people&ids=1,2                 → noms, années et métier pour les bandeaux nom
 *   POST api.php?action=outils_v3a_write {op: 'proxy_make', src}     → fabrique l'aperçu léger (ffmpeg, 540 lignes)
 * Les aperçus sont rangés hors des médias (DATA_DIR/montage-apercus : pas dans les sauvegardes) ; l'export du montage
 * reprend toujours la vidéo d'origine. En mode consultation ou sur un appareil invité : rien (lecture seule, aucune fiche).
 * Une personne vivante, confidentielle ou sans date sûre (cl_hidden_people, à défaut la même règle ici) : son nom seul,
 * jamais ses dates ni son métier.
 */

const OV3A_PROXY_DIR = 'montage-apercus';
const OV3A_PROXY_MAX_SOURCE = 8 * 1024 * 1024 * 1024; // 8 Go
const OV3A_PROXY_KEEP = 60; // les 60 derniers aperçus, les plus vieux s'en vont
const OV3A_PROXY_MAX_BYTES = 20 * 1024 * 1024 * 1024; // 20 Go en tout pour les aperçus, les plus vieux s'en vont
const OV3A_PROXY_MAX_SECONDS = 4 * 3600; // un aperçu couvre 4 h de vidéo au plus

function ov3a_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** « media/nom%20du%20fichier.mp4 » → le chemin du fichier dans les médias (jamais ailleurs), ou '' */
function ov3a_media_path(string $src): string
{
    if (!preg_match('#^media/[A-Za-z0-9._%\-]{1,240}$#', $src)) { return ''; }
    $name = basename(rawurldecode(substr($src, 6)));
    if ($name === '' || $name[0] === '.' || str_contains($name, '/') || str_contains($name, '\\')) { return ''; }
    $root = realpath(MEDIA_DIR);
    $file = $root !== false ? realpath($root . DIRECTORY_SEPARATOR . $name) : false;
    if ($root === false || $file === false || !is_file($file) || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)) { return ''; }
    return $file;
}

function ov3a_ffmpeg(): ?string
{
    if (!function_exists('exec')) { return null; }
    foreach (['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg', '/opt/local/bin/ffmpeg'] as $b) { if (is_executable($b)) { return $b; } }
    // 🪟 Windows (winget, Chocolatey, Scoop, C:\ffmpeg\bin) et le PATH : aussi servi à l'export du site web (website_av_clean, lib/website.php)
    $win = DIRECTORY_SEPARATOR === '\\';
    $dirs = $win ? ['C:\\ffmpeg\\bin', (getenv('ProgramFiles') ?: 'C:\\Program Files') . '\\ffmpeg\\bin', (string) getenv('LOCALAPPDATA') . '\\Microsoft\\WinGet\\Links',
        (getenv('ProgramData') ?: 'C:\\ProgramData') . '\\chocolatey\\bin', (string) getenv('USERPROFILE') . '\\scoop\\shims'] : ['/snap/bin'];
    foreach (array_merge($dirs, explode(PATH_SEPARATOR, (string) getenv('PATH'))) as $d) {
        $d = rtrim(trim($d), '\\/');
        if ($d === '' || !($win ? preg_match('#^[A-Za-z]:\\\\#', $d . '\\') : str_starts_with($d, '/'))) { continue; } // des dossiers complets seulement (jamais « . »)
        $b = $d . DIRECTORY_SEPARATOR . ($win ? 'ffmpeg.exe' : 'ffmpeg');
        if (is_file($b) && ($win || is_executable($b))) { return $b; }
    }
    return null;
}

/** l'aperçu d'un fichier : son nom dépend du fichier (taille, date) ; un fichier changé en refait un */
function ov3a_proxy_base(string $file): string
{
    return DATA_DIR . '/' . OV3A_PROXY_DIR . '/p' . substr(md5(basename($file) . '|' . filesize($file) . '|' . filemtime($file)), 0, 16);
}

function ov3a_proxy_existing(string $file): string
{
    foreach (['.mp4', '.webm'] as $e) { $p = ov3a_proxy_base($file) . $e; if (is_file($p) && filesize($p) > 0) { return $p; } }
    return '';
}

function ov3a_proxy_url(string $src): string
{
    return 'api.php?action=outils_v3a&op=proxy&src=' . rawurlencode($src);
}

function ov3a_proxy_list(array $srcs): array
{
    $out = [];
    foreach (array_slice($srcs, 0, 500) as $src) {
        if (!is_string($src)) { continue; }
        $f = ov3a_media_path($src);
        if ($f !== '' && ov3a_proxy_existing($f) !== '') { $out[$src] = ov3a_proxy_url($src); }
    }
    return ['ffmpeg' => ov3a_ffmpeg() !== null, 'proxies' => (object) $out];
}

function ov3a_proxy_make(string $src): array
{
    $file = ov3a_media_path($src);
    if ($file === '') { throw new RuntimeException('Cette vidéo n’est pas un média de la base.'); }
    if (filesize($file) > OV3A_PROXY_MAX_SOURCE) { throw new RuntimeException('Vidéo trop lourde pour un aperçu (8 Go au plus).'); }
    if (ov3a_proxy_existing($file) !== '') { return ['src' => $src, 'url' => ov3a_proxy_url($src), 'made' => false]; }
    $ff = ov3a_ffmpeg();
    if ($ff === null) { throw new RuntimeException('ffmpeg est introuvable sur cet ordinateur : l’aperçu léger ne peut pas être fait.'); }
    $dir = DATA_DIR . '/' . OV3A_PROXY_DIR;
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) { throw new RuntimeException('Dossier des aperçus impossible à créer.'); }
    @set_time_limit(1800);
    $base = ov3a_proxy_base($file);
    $vf = escapeshellarg("scale=-2:'min(540,ih)'");
    $tries = [
        [$base . '.mp4', '-c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart'],
        [$base . '.webm', '-c:v libvpx -b:v 900k -deadline realtime -cpu-used 8 -c:a libopus -b:a 96k'],
    ];
    $err = '';
    // ffmpeg borné dans le temps (coreutils « timeout » s'il est là) ; chaque argument passe par escapeshellarg
    $to = is_executable('/usr/bin/timeout') ? '/usr/bin/timeout 3600 ' : '';
    foreach ($tries as [$out, $codec]) {
        $tmp = $out . '.' . getmypid() . '.part'; // un fichier à soi : deux demandes en même temps ne se mélangent pas
        @unlink($tmp);
        $cmd = $to . escapeshellarg($ff) . ' -nostdin -v error -y -format_whitelist ' . MEDIA_FFMPEG_FORMATS . ' -i ' . escapeshellarg($file) . ' -t ' . OV3A_PROXY_MAX_SECONDS . ' -vf ' . $vf . ' -r 25 ' . $codec . ' -f ' . (str_ends_with($out, '.mp4') ? 'mp4' : 'webm') . ' ' . escapeshellarg($tmp);
        $o = []; $code = 1; exec($cmd . ' 2>&1', $o, $code);
        if ($code === 0 && is_file($tmp) && filesize($tmp) > 0 && @rename($tmp, $out)) { ov3a_proxy_trim($dir); return ['src' => $src, 'url' => ov3a_proxy_url($src), 'made' => true]; }
        @unlink($tmp); $err = mb_substr(implode(' ', $o), 0, 200);
    }
    ov3a_proxy_trim($dir);
    throw new RuntimeException('L’aperçu léger n’a pas pu être fait' . ($err !== '' ? ' (' . $err . ')' : '') . '.');
}

/** le dossier des aperçus ne grossit pas sans fin : 60 aperçus et 20 Go au plus (les moins récemment servis partent), restes .part de plus de 6 h effacés */
function ov3a_proxy_trim(string $dir): void
{
    foreach (glob($dir . '/p*.part') ?: [] as $f) { if (@filemtime($f) < time() - 6 * 3600) { @unlink($f); } }
    $all = array_merge(glob($dir . '/p*.mp4') ?: [], glob($dir . '/p*.webm') ?: []);
    usort($all, static fn($a, $b) => (int) @filemtime($b) <=> (int) @filemtime($a)); // les plus récents d'abord
    $total = 0;
    foreach ($all as $i => $f) {
        $total += (int) @filesize($f);
        if ($i >= OV3A_PROXY_KEEP || ($i > 0 && $total > OV3A_PROXY_MAX_BYTES)) { @unlink($f); }
    }
}

/** sert l'aperçu (Range : on avance dans la vidéo) */
function ov3a_proxy_serve(string $src): never
{
    $file = ov3a_media_path($src);
    $p = $file !== '' ? ov3a_proxy_existing($file) : '';
    if ($p === '') { http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'Pas d’aperçu'; exit; }
    $size = (int) filesize($p); $start = 0; $end = max(0, $size - 1); $status = 200;
    if (empty($_SERVER['HTTP_RANGE']) || str_starts_with((string) $_SERVER['HTTP_RANGE'], 'bytes=0-')) { @touch($p); } // servi : il reste parmi les aperçus gardés
    header('Content-Type: ' . (str_ends_with($p, '.mp4') ? 'video/mp4' : 'video/webm'));
    header('X-Content-Type-Options: nosniff');
    header('Accept-Ranges: bytes');
    header('Cache-Control: private, no-store');
    $range = trim((string) ($_SERVER['HTTP_RANGE'] ?? ''));
    if ($size > 0 && $range !== '' && preg_match('/^bytes=(\d*)-(\d*)$/', $range, $m) && ($m[1] !== '' || $m[2] !== '')) {
        if ($m[1] === '') { $start = max(0, $size - (int) $m[2]); } else { $start = (int) $m[1]; if ($m[2] !== '') { $end = min((int) $m[2], $size - 1); } }
        if ($start >= $size || $start > $end) { http_response_code(416); header('Content-Range: bytes */' . $size); exit; }
        $status = 206; header('Content-Range: bytes ' . $start . '-' . $end . '/' . $size);
    }
    http_response_code($status);
    $len = $size > 0 ? $end - $start + 1 : 0;
    header('Content-Length: ' . $len);
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'HEAD' || $len === 0) { exit; }
    while (ob_get_level() > 0) { ob_end_clean(); }
    $h = fopen($p, 'rb'); if ($h === false) { exit; }
    fseek($h, $start); $left = $len;
    while ($left > 0 && !feof($h) && !connection_aborted()) { $c = fread($h, min(65536, $left)); if ($c === false || $c === '') { break; } echo $c; $left -= strlen($c); }
    fclose($h); exit;
}

/** les fiches pour les bandeaux nom : [{id, name, birth, death, job, hidden}] (au plus 50) */
/**
 * Les fiches des bandeaux nom. $living (🎬 montage plus pro) : le propriétaire, sur SON ordinateur, choisit d'écrire aussi les années
 * et le métier d'une personne vivante ou confidentielle dans SA vidéo — jamais en mode consultation (refusé plus haut) ni pour un appareil invité du réseau local.
 */
function ov3a_people(PDO $pdo, array $ids, bool $living = false): array
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', $ids), static fn($i) => $i > 0))), 0, 50);
    if (!$ids) { return ['people' => []]; }
    $hidden = [];
    if (function_exists('cl_hidden_people')) { $hidden = cl_hidden_people($pdo, $ids); }
    else { foreach ($ids as $i) { $hidden[$i] = true; } } // sans la règle commune : rien de plus que le nom (fail-closed)
    if ($living && !ov3a_kiosk() && (!function_exists('lan_device') || lan_device() === null)) { $hidden = []; }
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $occ = in_array('occupation', $cols, true) ? 'p.occupation' : "''";
    // un événement privé ne donne ni date ni métier
    $pub = in_array('is_private', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name'), true) ? ' AND COALESCE(e.is_private,0)=0' : '';
    $mk = implode(',', array_fill(0, count($ids), '?'));
    $st = $pdo->prepare("SELECT p.id, p.first_name, p.middle_name, p.last_name, p.prefix, p.suffix, {$occ} AS occ,
            (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL{$pub}) AS by,
            (SELECT MIN(e.year) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag IN ('DEAT','BURI','CREM') AND e.year IS NOT NULL{$pub}) AS dy,
            (SELECT COALESCE(NULLIF(TRIM(e.title),''),NULLIF(TRIM(e.description),'')) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=p.id AND t.gedcom_tag='OCCU'{$pub} ORDER BY e.year LIMIT 1) AS oe
        FROM persons p WHERE p.id IN ($mk)");
    $st->execute($ids);
    $rows = [];
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $id = (int) $r['id']; $hid = !empty($hidden[$id]);
        $name = function_exists('full_name') ? full_name($r) : trim(($r['first_name'] ?? '') . ' ' . ($r['last_name'] ?? ''));
        $rows[$id] = ['id' => $id, 'name' => $name !== '' ? $name : '…', 'hidden' => $hid,
            'birth' => $hid ? null : ($r['by'] !== null ? (int) $r['by'] : null), 'death' => $hid ? null : ($r['dy'] !== null ? (int) $r['dy'] : null),
            'job' => $hid ? '' : mb_substr(trim((string) (($r['occ'] ?? '') !== '' ? $r['occ'] : ($r['oe'] ?? ''))), 0, 80)];
    }
    return ['people' => array_values(array_filter(array_map(static fn($i) => $rows[$i] ?? null, $ids)))];
}

function outils_v3a_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (ov3a_kiosk()) { json_response(['error' => 'Mode consultation : lecture seule.'], 403); }
        if (!$isWrite && $action === 'outils_v3a') {
            $op = (string) ($_GET['op'] ?? '');
            if ($op === 'proxy') { ov3a_proxy_serve((string) ($_GET['src'] ?? '')); }
            if ($op === 'proxy_list') { $s = json_decode((string) ($_GET['srcs'] ?? '[]'), true); json_response(ov3a_proxy_list(is_array($s) ? $s : [])); }
            if ($op === 'people') {
                if (!function_exists('cl_hidden_people') && is_file(__DIR__ . '/carte_libre.php')) { require_once __DIR__ . '/carte_libre.php'; }
                if (!function_exists('lan_device') && is_file(__DIR__ . '/reseau_local.php')) { require_once __DIR__ . '/reseau_local.php'; }
                json_response(ov3a_people($pdo, explode(',', (string) ($_GET['ids'] ?? '')), (string) ($_GET['living'] ?? '') === '1'));
            }
            json_response(['error' => 'Demande inconnue.'], 400);
        }
        if ($isWrite && $action === 'outils_v3a_write') {
            $op = (string) ($payload['op'] ?? '');
            if ($op === 'proxy_make') { json_response(['result' => ov3a_proxy_make((string) ($payload['src'] ?? ''))]); }
            json_response(['error' => 'Demande inconnue.'], 400);
        }
        json_response(['error' => 'Demande inconnue.'], 400);
    } catch (RuntimeException $e) {
        json_response(['error' => $e->getMessage()], 400);
    }
}
