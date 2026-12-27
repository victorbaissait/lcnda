<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🔑 Services avec ma clé, la suite (voir lib/services_cle.php pour les règles communes) :
 *   ☁️ copie de secours WebDAV / S3 — CHIFFRÉE AVANT DE PARTIR : la sauvegarde est mise dans un ZIP AES-256 (backup_protected_db_zip,
 *      lib/backup.php, le même format que les copies protégées) avec une « clé de secours » tirée au hasard (≈ 150 bits), rangée par
 *      « 🔑 Mes clés » sur cet ordinateur. Le stockage ne reçoit que le fichier chiffré : il ne peut pas le lire. Pour la rouvrir :
 *      écran de démarrage → « Importer un fichier », avec la clé de secours (aussi 7-Zip). Sans la clé de secours, personne ne
 *      peut l'ouvrir : l'écran la montre une fois pour la noter sur papier.
 *      Branché sur la sauvegarde automatique (sa_run → svk_after_local_backup) et sur « dernière copie hors de cet ordinateur ».
 *   📱 ntfy : svk_notify($pdo, 'vol'|'backup'|'birthday', $texteSansNom, $texteAvecNoms, $idsPersonnes) ; sans nom au départ.
 *      Point d'accroche pour le suivi des vols et des trains : côté serveur svk_notify(...), côté page
 *      document.dispatchEvent(new CustomEvent('lcnda:notifier', {detail: {event: 'vol', anon: '…', named: '…', person_ids: []}})).
 *   📅 CalDAV : les mêmes choix que le .ics des anniversaires (echanges_ics_events, lib/echanges.php), un événement par ressource,
 *      seulement ce qui a changé ; vivants éteints au départ ; jamais une fiche confidentielle.
 *   ✉️ SMTP : les invitations de la cousinade, par la boîte de la personne (client SMTP écrit ici : aucune bibliothèque), TLS
 *      obligatoire (direct ou STARTTLS), seulement à des invités de cette cousinade, « un test à moi d'abord », suivi « envoyé »,
 *      au plus N par heure et une toutes les 2 secondes.
 */

const SVK_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function svk_sent_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS svk_sent (id INTEGER PRIMARY KEY AUTOINCREMENT, service TEXT NOT NULL, ref TEXT NOT NULL DEFAULT '', target TEXT NOT NULL DEFAULT '',
        ok INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL DEFAULT 0)");
    $pdo->exec('CREATE INDEX IF NOT EXISTS svk_sent_ref ON svk_sent(service, ref)');
}
function svk_sent_count(PDO $pdo, string $service, int $since): int
{
    if (!db_table_exists($pdo, 'svk_sent')) { return 0; }
    $q = $pdo->prepare('SELECT COUNT(*) FROM svk_sent WHERE service=? AND created_at>=? AND ok=1'); $q->execute([$service, $since]);
    return (int) $q->fetchColumn();
}

/* ═════════ ☁️ copie de secours chiffrée ═════════ */

/** la clé de secours : 6 groupes de 5 signes (≈ 150 bits), lisible à recopier */
function svk_new_secret(): string
{
    $g = [];
    for ($i = 0; $i < 6; $i++) { $s = ''; for ($j = 0; $j < 5; $j++) { $s .= SVK_ALPHA[random_int(0, strlen(SVK_ALPHA) - 1)]; } $g[] = $s; }
    return implode('-', $g);
}
function svk_backup_secret(PDO $pdo): string
{
    $s = svk_get_key($pdo, 'copie-chiffree');
    if ($s !== null) { return $s; }
    $s = svk_new_secret();
    if (!svk_set_key($pdo, 'copie-chiffree', $s)) { throw new LcndaBadInput(i18n_t('« 🔑 Mes clés » n’est pas encore là : la clé de secours ne peut pas être rangée.')); }
    return $s;
}

/** la copie chiffrée, dans un fichier temporaire → [chemin, nom] */
function svk_backup_make(PDO $pdo, string $secret): array
{
    if (!function_exists('backup_protected_db_zip')) { require_once __DIR__ . '/backup.php'; }
    $gid = defined('GENEALOGY_ID') && GENEALOGY_ID !== '' ? preg_replace('/[^A-Za-z0-9_-]/', '', (string) GENEALOGY_ID) . '-' : '';
    $name = 'lcnda-copie-chiffree-' . $gid . date('Ymd-His') . '-' . bin2hex(random_bytes(2)) . '.zip';
    $tmp = sys_get_temp_dir() . '/' . $name;
    try { $pdo->exec('PRAGMA wal_checkpoint(PASSIVE)'); } catch (Throwable $_) {}
    backup_protected_db_zip(DB_PATH, $tmp, $secret);
    return [$tmp, $name];
}

function svk_webdav_cfg(PDO $pdo, array $b): array
{
    $base = svk_user_url($b['url'], (bool) $b['private_ok']); if ($base === '') { throw new LcndaBadInput(i18n_t('Adresse WebDAV refusée.')); }
    return ['base' => rtrim($base, '/') . '/', 'host' => strtolower((string) parse_url($base, PHP_URL_HOST)), 'basic' => [$b['user'], (string) svk_get_key($pdo, 'webdav')], 'private_ok' => (bool) $b['private_ok']];
}
function svk_dav(array $c, string $method, string $url, array $o = []): array
{
    return svk_http($o + ['method' => $method, 'url' => $url, 'hosts' => [$c['host']], 'private_ok' => $c['private_ok'], 'basic' => $c['basic'], 'max' => 4 * 1024 * 1024, 'timeout' => 60]);
}
/** les fichiers d'un dossier WebDAV (PROPFIND, profondeur 1) */
function svk_dav_list(array $c): array
{
    $r = svk_dav($c, 'PROPFIND', $c['base'], ['headers' => ['Depth: 1', 'Content-Type: application/xml; charset=utf-8'], 'body' => '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getlastmodified/></d:prop></d:propfind>']);
    if ($r['code'] !== 207) { throw new RuntimeException(svk_http_error($r['code'])); }
    $d = svk_xml($r['body']); $out = [];
    foreach ($d->getElementsByTagNameNS('DAV:', 'href') as $h) { $out[] = rawurldecode(basename(rtrim((string) $h->textContent, '/'))); }
    return $out;
}

/** S3 : signature v4 → en-têtes */
function svk_s3_headers(string $method, string $url, string $region, string $access, string $secret, string $payloadHash): array
{
    $p = parse_url($url); $host = (string) $p['host'] . (isset($p['port']) ? ':' . $p['port'] : '');
    $t = gmdate('Ymd\THis\Z'); $day = substr($t, 0, 8);
    $q = [];
    if (!empty($p['query'])) { foreach (explode('&', (string) $p['query']) as $kv) { [$k, $v] = array_pad(explode('=', $kv, 2), 2, ''); $q[rawurlencode(rawurldecode($k))] = rawurlencode(rawurldecode($v)); } ksort($q); }
    $cq = implode('&', array_map(static fn($k, $v) => $k . '=' . $v, array_keys($q), $q));
    $ch = "host:{$host}\nx-amz-content-sha256:{$payloadHash}\nx-amz-date:{$t}\n"; $sh = 'host;x-amz-content-sha256;x-amz-date';
    $creq = implode("\n", [$method, (string) ($p['path'] ?? '/') ?: '/', $cq, $ch, $sh, $payloadHash]);
    $scope = "{$day}/{$region}/s3/aws4_request";
    $sts = "AWS4-HMAC-SHA256\n{$t}\n{$scope}\n" . hash('sha256', $creq);
    $k = hash_hmac('sha256', 'aws4_request', hash_hmac('sha256', 's3', hash_hmac('sha256', $region, hash_hmac('sha256', $day, 'AWS4' . $secret, true), true), true), true);
    return ['x-amz-date: ' . $t, 'x-amz-content-sha256: ' . $payloadHash, 'Authorization: AWS4-HMAC-SHA256 Credential=' . $access . '/' . $scope . ', SignedHeaders=' . $sh . ', Signature=' . hash_hmac('sha256', $sts, $k)];
}
function svk_s3_cfg(PDO $pdo, array $b): array
{
    $ep = svk_user_url($b['s3_endpoint'], (bool) $b['private_ok']); if ($ep === '') { throw new LcndaBadInput(i18n_t('Adresse du stockage S3 refusée.')); }
    return ['base' => rtrim($ep, '/') . '/' . $b['s3_bucket'] . '/', 'host' => strtolower((string) parse_url($ep, PHP_URL_HOST)), 'prefix' => $b['s3_prefix'] !== '' ? $b['s3_prefix'] . '/' : '',
        'region' => $b['s3_region'], 'access' => $b['s3_access'], 'secret' => (string) svk_get_key($pdo, 's3'), 'private_ok' => (bool) $b['private_ok']];
}
function svk_s3(array $c, string $method, string $url, array $o = [], string $hash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'): array
{
    return svk_http($o + ['method' => $method, 'url' => $url, 'hosts' => [$c['host']], 'private_ok' => $c['private_ok'], 'max' => 4 * 1024 * 1024, 'timeout' => 60,
        'headers' => svk_s3_headers($method, $url, $c['region'], $c['access'], $c['secret'], $hash)]);
}
function svk_s3_list(array $c): array
{
    $r = svk_s3($c, 'GET', $c['base'] . '?list-type=2&prefix=' . rawurlencode($c['prefix'] . 'lcnda-copie-chiffree-'));
    if ($r['code'] !== 200) { throw new RuntimeException(svk_http_error($r['code'])); }
    $out = [];
    foreach (svk_xml($r['body'])->getElementsByTagName('Key') as $k) { $out[] = basename((string) $k->textContent); }
    return $out;
}

/** envoie une copie chiffrée ; garde les N dernières ; note la « dernière copie hors de cet ordinateur » */
function svk_backup_run(PDO $pdo, string $why = 'manual'): array
{
    @set_time_limit(0);
    $o = svk_options($pdo); $b = $o['backup']; $kind = $b['kind'] === 's3' ? 's3' : 'webdav';
    [$ok, $miss] = svk_ready($pdo, $kind, $o);
    if (!$ok) { throw new LcndaBadInput(i18n_t('La copie de secours est éteinte : il manque {m}.', ['m' => implode(', ', $miss)])); }
    $secret = svk_backup_secret($pdo);
    $tmp = '';
    try {
        [$tmp, $name] = svk_backup_make($pdo, $secret);
        $size = (int) filesize($tmp);
        if ($size > 4 * 1024 * 1024 * 1024) { throw new RuntimeException(i18n_t('Copie trop grosse (4 Go au plus).')); }
        $deleted = 0;
        if ($kind === 'webdav') {
            $c = svk_webdav_cfg($pdo, $b);
            try { svk_dav($c, 'MKCOL', $c['base'], ['timeout' => 20]); } catch (Throwable $_) {} // déjà là : 405, sans gravité
            $r = svk_dav($c, 'PUT', $c['base'] . rawurlencode($name), ['file' => $tmp, 'timeout' => 900, 'headers' => ['Content-Type: application/zip']]);
            if (!in_array($r['code'], [200, 201, 204], true) || svk_web_page($r)) { throw new RuntimeException(svk_http_error($r['code'])); }
            try {
                $mine = array_values(array_filter(svk_dav_list($c), static fn($n) => (bool) preg_match('/^lcnda-copie-chiffree-[A-Za-z0-9_-]*\d{8}-\d{6}-[0-9a-f]{4}\.zip$/', $n)));
                rsort($mine);
                foreach (array_slice($mine, $b['keep']) as $old) { $x = svk_dav($c, 'DELETE', $c['base'] . rawurlencode($old), ['timeout' => 20]); if ($x['code'] < 300) { $deleted++; } }
            } catch (Throwable $_) {}
            $where = 'WebDAV · ' . $c['host'];
        } else {
            $c = svk_s3_cfg($pdo, $b);
            $url = $c['base'] . str_replace('%2F', '/', rawurlencode($c['prefix'] . $name));
            $r = svk_s3($c, 'PUT', $url, ['file' => $tmp, 'timeout' => 900], (string) hash_file('sha256', $tmp));
            if (!in_array($r['code'], [200, 201, 204], true) || svk_web_page($r)) { throw new RuntimeException(svk_http_error($r['code'])); }
            try {
                $mine = array_values(array_filter(svk_s3_list($c), static fn($n) => (bool) preg_match('/^lcnda-copie-chiffree-[A-Za-z0-9_-]*\d{8}-\d{6}-[0-9a-f]{4}\.zip$/', $n)));
                rsort($mine);
                foreach (array_slice($mine, $b['keep']) as $old) { $x = svk_s3($c, 'DELETE', $c['base'] . str_replace('%2F', '/', rawurlencode($c['prefix'] . $old)), ['timeout' => 20]); if ($x['code'] < 300) { $deleted++; } }
            } catch (Throwable $_) {}
            $where = 'S3 · ' . $c['host'];
        }
        $o = svk_options($pdo);
        $o['backup']['last'] = ['time' => time(), 'file' => $name, 'size' => $size, 'where' => $where, 'why' => $why];
        $o['backup']['last_error'] = null;
        svk_options_save($pdo, $o);
        // 🛟 « dernière copie hors de cet ordinateur » (lib/heritage.php offsite_status) : la copie chiffrée compte
        if (function_exists('offsite_settings')) { $s = offsite_settings($pdo); $s['last'] = ['time' => time(), 'dir' => '☁️ ' . $where, 'file' => $name]; $s['remote'] = $where; offsite_save_settings($pdo, $s); }
        return ['ok' => true, 'file' => $name, 'size' => $size, 'where' => $where, 'deleted' => $deleted];
    } catch (Throwable $e) {
        $msg = $e instanceof RuntimeException ? $e->getMessage() : i18n_t('Échec de la copie de secours.');
        try { $o = svk_options($pdo); $o['backup']['last_error'] = ['time' => time(), 'error' => $msg]; svk_options_save($pdo, $o); } catch (Throwable $_) {}
        try { svk_notify($pdo, 'backup', i18n_t('La copie de secours en ligne a raté.')); } catch (Throwable $_) {}
        throw $e instanceof LcndaBadInput ? $e : new RuntimeException($msg);
    } finally {
        if ($tmp !== '' && is_file($tmp)) { @unlink($tmp); }
    }
}

/**
 * Appelé par la sauvegarde automatique (lib/sauvegarde_auto.php, fin de sa_run) : 📱 un message si elle rate ; si la copie en ligne
 * est due, elle est seulement NOTÉE (« pending ») — l'envoi, qui peut durer, est fait ensuite par la page (op backup_due), jamais
 * pendant la sauvegarde ni à la fermeture de l'app.
 */
function svk_after_local_backup(array $res, string $kind): void
{
    try {
        if (svk_guest() || !function_exists('db') || !is_file(DB_PATH)) { return; }
        $pdo = db();
        if (empty($res['ok']) && empty($res['busy'])) { svk_notify($pdo, 'backup', i18n_t('La sauvegarde automatique a raté.')); return; }
        if (empty($res['files'])) { return; }
        $o = svk_options($pdo);
        if (!svk_backup_is_due($pdo, $o)) { return; }
        $o['backup']['pending'] = time(); svk_options_save($pdo, $o);
    } catch (Throwable $_) {
        // jamais bloquant : la sauvegarde locale est faite
    }
}
function svk_backup_is_due(PDO $pdo, array $o): bool
{
    $b = $o['backup'];
    if (!$b['auto'] || !svk_ready($pdo, 'backup', $o)[0]) { return false; }
    if ($b['last'] && time() - (int) $b['last']['time'] < $b['every_hours'] * 3600 - 300) { return false; }
    if ($b['last_error'] && time() - (int) $b['last_error']['time'] < 3600) { return false; } // une erreur : on réessaie au plus une fois par heure
    return true;
}
/** POST backup_due (la page, après une sauvegarde automatique) : envoie la copie chiffrée si elle est notée et toujours due */
function svk_backup_due(PDO $pdo): array
{
    $o = svk_options($pdo);
    if (empty($o['backup']['pending'])) { return ['ran' => false]; }
    $o['backup']['pending'] = 0; svk_options_save($pdo, $o);
    if (!svk_backup_is_due($pdo, $o)) { return ['ran' => false]; }
    try { return ['ran' => true] + svk_backup_run($pdo, 'auto'); } catch (Throwable $e) { return ['ran' => true, 'ok' => false, 'error' => $e->getMessage()]; }
}

/* ═════════ 📱 ntfy ═════════ */

function svk_ntfy_cfg(PDO $pdo, array $n): array
{
    $srv = svk_user_url($n['server'] ?: 'https://ntfy.sh', (bool) $n['private_ok']); if ($srv === '') { throw new LcndaBadInput(i18n_t('Adresse du serveur ntfy refusée.')); }
    $host = strtolower((string) parse_url($srv, PHP_URL_HOST));
    return ['url' => ($host === 'ntfy.sh' ? svk_base('https://ntfy.sh') : rtrim($srv, '/')) . '/' . $n['topic'], 'host' => $host, 'private_ok' => (bool) $n['private_ok']];
}

/**
 * Un message au téléphone. $anon : le texte sans nom (envoyé au départ) ; $named : avec les noms (seulement si « les noms » est coché,
 * et si aucune des personnes n'est confidentielle — jamais — ni vivante sans la case « personnes vivantes »).
 * → ['sent' => bool, 'why' => …]
 */
function svk_notify(PDO $pdo, string $event, string $anon, string $named = '', array $personIds = []): array
{
    if (svk_guest()) { return ['sent' => false, 'why' => 'guest']; }
    $o = svk_options($pdo); $n = $o['ntfy'];
    if (!svk_ready($pdo, 'ntfy', $o)[0]) { return ['sent' => false, 'why' => 'off']; }
    $flags = ['vol' => 'ev_vol', 'train' => 'ev_vol', 'backup' => 'ev_backup', 'birthday' => 'ev_birthday', 'test' => null]; // null : l'essai, toujours permis
    if (!array_key_exists($event, $flags)) { return ['sent' => false, 'why' => 'event']; }
    $flag = $flags[$event];
    if ($flag !== null && !$n[$flag]) { return ['sent' => false, 'why' => 'event_off']; }
    if (svk_sent_count($pdo, 'ntfy', time() - 3600) >= 30) { return ['sent' => false, 'why' => 'rate']; }
    $text = svk_txt($anon, 400);
    if ($n['names'] && $named !== '') {
        $why = [envoi_fiches($pdo, $personIds), envoi_texte($pdo, $named)];
        if (!in_array('private', $why, true) && (!in_array('living', $why, true) || $n['allow_living'])) { $text = svk_txt($named, 400); }
    }
    if ($text === '') { return ['sent' => false, 'why' => 'empty']; }
    $c = svk_ntfy_cfg($pdo, $n); $tok = svk_get_key($pdo, 'ntfy');
    $tags = ['vol' => 'airplane', 'train' => 'train', 'backup' => 'floppy_disk', 'birthday' => 'birthday', 'test' => 'wave'][$event];
    $r = svk_http(['method' => 'POST', 'url' => $c['url'], 'hosts' => [$c['host']], 'private_ok' => $c['private_ok'], 'max' => 64 * 1024, 'timeout' => 8, 'body' => $text,
        'headers' => array_merge(['Title: LCNDA', 'Tags: ' . $tags, 'Content-Type: text/plain; charset=utf-8'], $tok !== null ? ['Authorization: Bearer ' . $tok] : [])]);
    $ok = $r['code'] >= 200 && $r['code'] < 300 && !svk_web_page($r); // la page d'un wifi d'hôtel n'est pas un avis envoyé
    svk_sent_ensure($pdo); $pdo->prepare('INSERT INTO svk_sent(service, ref, ok, created_at) VALUES(?,?,?,?)')->execute(['ntfy', $event, $ok ? 1 : 0, time()]);
    if (!$ok) { throw new RuntimeException(svk_http_error($r['code'])); }
    return ['sent' => true, 'text' => $text];
}

/** une fois par jour (la page ouverte le demande) : « Anniversaire demain » des personnes vivantes, sans nom au départ */
function svk_daily(PDO $pdo): array
{
    $o = svk_options($pdo); $n = $o['ntfy']; $today = date_ici('Y-m-d');
    if (!$n['ev_birthday'] || $n['last_birthday'] === $today || !svk_ready($pdo, 'ntfy', $o)[0]) { return ['sent' => false]; }
    $o['ntfy']['last_birthday'] = $today; svk_options_save($pdo, $o);
    require_once __DIR__ . '/calendars.php'; require_once __DIR__ . '/envoi_prive.php'; envoi_sans_confidentiel($pdo);
    $t = jour_ici()->modify('+1 day'); $md = (int) $t->format('n') * 100 + (int) $t->format('j');
    $ids = []; $names = [];
    try { $ev = genea_calendar_events($pdo, [], [$md], ['BIRT'])['events'] ?? []; } catch (Throwable $_) { $ev = []; }
    foreach ($ev as $e) { if ((int) ($e['m'] ?? 0) * 100 + (int) ($e['d'] ?? 0) !== $md) { continue; } foreach ((array) ($e['who'] ?? []) as $w) { $ids[] = (int) $w['id']; $names[(int) $w['id']] = (string) $w['name']; } }
    $f = svk_people_flags($pdo, $ids);
    $living = array_values(array_diff($f['living'], $f['private']));
    if (!$living) { return ['sent' => false, 'none' => true]; }
    $anon = count($living) > 1 ? i18n_t('{n} anniversaires demain.', ['n' => (string) count($living)]) : i18n_t('Un anniversaire demain.');
    $named = i18n_t('Anniversaire demain : {names}.', ['names' => implode(', ', array_map(static fn($id) => $names[$id], $living))]);
    return svk_notify($pdo, 'birthday', $anon, $named, $living);
}

/* ═════════ 📅 CalDAV ═════════ */

function svk_caldav_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS svk_caldav (uid TEXT PRIMARY KEY, hash TEXT NOT NULL DEFAULT '', file TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL DEFAULT 0)");
}

/** les événements à mettre dans l'agenda : [uid => texte .ics complet] */
function svk_caldav_events(PDO $pdo, array $c): array
{
    require_once __DIR__ . '/echanges.php'; require_once __DIR__ . '/calendars.php'; require_once __DIR__ . '/envoi_prive.php';
    envoi_sans_confidentiel($pdo); // 🔒 un événement confidentiel ne part pas, comme dans le fichier .ics
    $groups = array_values(array_filter(['birth', 'union', 'death', 'feast'], static fn($g) => !empty($c['g_' . $g])));
    $out = [];
    if ($groups) {
        // « aucune date assez précise » n'est pas une erreur ici : l'agenda reste simplement vide de ces dates
        try { $r = echanges_ics_events($pdo, ['who' => 'all', 'groups' => implode(',', $groups), 'alarm' => '1', 'no_living' => $c['allow_living'] ? '0' : '1']); } catch (RuntimeException $_) { $r = ['events' => []]; }
        foreach ($r['events'] as $uid => $lines) { $out[$uid] = $lines; }
    }
    if ($c['cousinades'] && db_table_exists($pdo, 'cousinades')) {
        $stamp = gmdate('Ymd\THis\Z');
        foreach ($pdo->query("SELECT id, title, date_text, place_text FROM cousinades WHERE deleted_at IS NULL")->fetchAll(PDO::FETCH_ASSOC) as $cz) {
            $dt = trim((string) $cz['date_text']); $y = $m = $d = 0;
            if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $dt, $x)) { [$y, $m, $d] = [(int) $x[1], (int) $x[2], (int) $x[3]]; }
            elseif (preg_match('/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/', $dt, $x)) { [$d, $m, $y] = [(int) $x[1], (int) $x[2], (int) $x[3]]; }
            if (!$y || !checkdate($m, $d, $y)) { continue; }
            $next = (new DateTimeImmutable(sprintf('%04d-%02d-%02d', $y, $m, $d)))->modify('+1 day');
            $uid = 'lcnda-cousinade-' . (int) $cz['id'] . '@lcnda.local';
            $out[$uid] = ['BEGIN:VEVENT', 'UID:' . $uid, 'DTSTAMP:' . $stamp, sprintf('DTSTART;VALUE=DATE:%04d%02d%02d', $y, $m, $d), 'DTEND;VALUE=DATE:' . $next->format('Ymd'),
                'SUMMARY:' . echanges_ics_text('🎉 ' . ((string) $cz['title'] ?: 'Cousinade')), ...($cz['place_text'] !== '' ? ['LOCATION:' . echanges_ics_text((string) $cz['place_text'])] : []), 'END:VEVENT'];
        }
    }
    $res = [];
    foreach ($out as $uid => $lines) {
        $res[$uid] = implode('', array_map('echanges_fold', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LCNDA//Genealogie//FR', 'CALSCALE:GREGORIAN', ...$lines, 'END:VCALENDAR']));
    }
    return $res;
}

/** l'empreinte d'un rendez-vous, sans DTSTAMP (l'heure de fabrication change à chaque passe : seul le contenu compte) */
function svk_caldav_hash(string $ics): string
{
    return sha1((string) preg_replace('/^DTSTAMP:[^\r\n]*\r?\n/m', '', $ics));
}

/** une passe de synchronisation (150 changements au plus : la page rappelle tant qu'il en reste) */
function svk_caldav_sync(PDO $pdo): array
{
    @set_time_limit(300);
    $o = svk_options($pdo); $c = $o['caldav'];
    [$ok, $miss] = svk_ready($pdo, 'caldav', $o);
    if (!$ok) { throw new LcndaBadInput(i18n_t('L’agenda est éteint : il manque {m}.', ['m' => implode(', ', $miss)])); }
    $base = svk_user_url($c['url'], (bool) $c['private_ok']); if ($base === '') { throw new LcndaBadInput(i18n_t('Adresse CalDAV refusée.')); }
    $dc = ['base' => rtrim($base, '/') . '/', 'host' => strtolower((string) parse_url($base, PHP_URL_HOST)), 'basic' => [$c['user'], (string) svk_get_key($pdo, 'caldav')], 'private_ok' => (bool) $c['private_ok']];
    $want = svk_caldav_events($pdo, $c);
    svk_caldav_ensure($pdo);
    $have = [];
    foreach ($pdo->query('SELECT uid, hash, file FROM svk_caldav')->fetchAll(PDO::FETCH_ASSOC) as $r) { $have[$r['uid']] = $r; }
    $budget = 150; $put = 0; $del = 0; $errors = 0;
    foreach ($want as $uid => $ics) {
        $h = svk_caldav_hash($ics);
        if (isset($have[$uid]) && $have[$uid]['hash'] === $h) { continue; }
        if ($budget-- <= 0) { break; }
        $file = 'lcnda-' . substr(sha1($uid), 0, 24) . '.ics';
        $r = svk_dav($dc, 'PUT', $dc['base'] . $file, ['body' => $ics, 'headers' => ['Content-Type: text/calendar; charset=utf-8'], 'timeout' => 20]);
        if (svk_web_page($r) || in_array($r['code'], [401, 403], true)) { throw new RuntimeException(svk_http_error($r['code'])); }
        if (in_array($r['code'], [200, 201, 204], true)) { $pdo->prepare('INSERT OR REPLACE INTO svk_caldav(uid, hash, file, updated_at) VALUES(?,?,?,?)')->execute([$uid, $h, $file, time()]); $put++; }
        else { $errors++; }
    }
    foreach ($have as $uid => $r) {
        if (isset($want[$uid])) { continue; }
        if ($budget-- <= 0) { break; }
        $x = svk_dav($dc, 'DELETE', $dc['base'] . $r['file'], ['timeout' => 20]);
        if (($x['code'] < 300 && !svk_web_page($x)) || $x['code'] === 404) { $pdo->prepare('DELETE FROM svk_caldav WHERE uid=?')->execute([$uid]); $del++; } else { $errors++; }
    }
    $left = 0;
    $now = []; foreach ($pdo->query('SELECT uid, hash FROM svk_caldav')->fetchAll(PDO::FETCH_KEY_PAIR) as $u => $h) { $now[$u] = $h; }
    foreach ($want as $uid => $ics) { if (($now[$uid] ?? '') !== svk_caldav_hash($ics)) { $left++; } }
    foreach ($now as $uid => $_) { if (!isset($want[$uid])) { $left++; } }
    $o = svk_options($pdo); $o['caldav']['last'] = ['time' => time(), 'count' => count($want), 'put' => $put, 'deleted' => $del, 'errors' => $errors]; svk_options_save($pdo, $o);
    return ['ok' => !$errors, 'count' => count($want), 'put' => $put, 'deleted' => $del, 'errors' => $errors, 'left' => $left];
}

/* ═════════ ✉️ SMTP ═════════ */

/** un en-tête sûr : sans retour à la ligne (pas d'injection d'en-tête) ; non-ASCII en mot encodé */
function svk_mime_word(string $s): string
{
    $s = str_replace(["\r", "\n"], ' ', $s);
    return preg_match('/[^\x20-\x7e]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s;
}

/** le message complet (RFC 5322), texte en UTF-8 encodé en base64 */
function svk_mail_build(string $fromAddr, string $fromName, array $to, string $subject, string $body): string
{
    $dom = substr((string) strrchr($fromAddr, '@'), 1) ?: 'lcnda.local';
    $h = ['Date: ' . date(DATE_RFC2822), 'From: ' . ($fromName !== '' ? '"' . svk_mime_word(str_replace('"', '', $fromName)) . '" ' : '') . '<' . $fromAddr . '>',
        'To: ' . implode(', ', array_map(static fn($a) => '<' . $a . '>', $to)), 'Subject: ' . svk_mime_word($subject),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $dom . '>', 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', 'X-Mailer: LCNDA'];
    $norm = str_replace("\n", "\r\n", str_replace(["\r\n", "\r"], "\n", $body));
    $b = rtrim(chunk_split(base64_encode($norm), 76, "\r\n"));
    return implode("\r\n", $h) . "\r\n\r\n" . $b . "\r\n";
}

/** une conversation SMTP : connexion vérifiée (anti-SSRF), TLS obligatoire, AUTH, envoi (ou seulement l'authentification : $to vide) */
function svk_smtp(array $s, string $pass, array $to, string $msg): void
{
    $host = $s['host']; $port = (int) $s['port']; $priv = (bool) $s['private_ok'];
    $plainTest = getenv('GENEALOGY_TEST') === '1' && getenv('LCNDA_TEST_SVK_SMTP_PLAIN') === '1' && $host === '127.0.0.1';
    if (!$plainTest) {
        $ips = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : (gethostbynamel($host) ?: []);
        if (!$ips) { throw new RuntimeException(i18n_t('Serveur d’envoi introuvable : vérifie son nom.')); }
        foreach ($ips as $ip) { if (!svk_ip_ok($ip, $priv)) { throw new LcndaBadInput(i18n_t('Adresse refusée : ce serveur est sur un réseau privé. Coche « Serveur de mon réseau » si c’est le tien.')); } }
        $ip = $ips[0];
    } else { $ip = '127.0.0.1'; }
    $ctx = stream_context_create(['ssl' => ['peer_name' => $host, 'verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true]]);
    $tls = $s['security'] === 'tls' && !$plainTest;
    $fp = @stream_socket_client(($tls ? 'ssl://' : 'tcp://') . (str_contains($ip, ':') ? '[' . $ip . ']' : $ip) . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) { throw new RuntimeException(i18n_t('Le serveur d’envoi ne répond pas (port {p}).', ['p' => (string) $port])); }
    stream_set_timeout($fp, 30);
    $read = static function () use ($fp): array { $all = ''; $code = 0; for ($i = 0; $i < 100; $i++) { $l = fgets($fp, 2048); if ($l === false) { break; } $all .= $l; $code = (int) substr($l, 0, 3); if (strlen($l) < 4 || $l[3] !== '-') { break; } } return [$code, $all]; };
    $cmd = static function (string $c, array $okCodes, string $what) use ($fp, $read): array { fwrite($fp, $c . "\r\n"); [$code, $all] = $read(); if (!in_array($code, $okCodes, true)) { throw new RuntimeException(i18n_t('Le serveur d’envoi refuse ({what}, code {c}).', ['what' => $what, 'c' => (string) $code])); } return [$code, $all]; };
    try {
        [$code] = $read(); if ($code !== 220) { throw new RuntimeException(i18n_t('Le serveur d’envoi refuse (accueil, code {c}).', ['c' => (string) $code, 'what' => ''])); }
        [, $ehlo] = $cmd('EHLO lcnda.local', [250], 'EHLO');
        if (!$tls && !$plainTest) {
            if (!preg_match('/STARTTLS/i', $ehlo)) { throw new RuntimeException(i18n_t('Ce serveur ne propose pas de connexion chiffrée : rien n’est envoyé.')); }
            $cmd('STARTTLS', [220], 'STARTTLS');
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) { throw new RuntimeException(i18n_t('Connexion chiffrée impossible (certificat ?) : rien n’est envoyé.')); }
            $cmd('EHLO lcnda.local', [250], 'EHLO');
        }
        try { $cmd('AUTH PLAIN ' . base64_encode("\0" . $s['user'] . "\0" . $pass), [235], 'AUTH'); }
        catch (RuntimeException $_) {
            $cmd('AUTH LOGIN', [334], 'AUTH'); $cmd(base64_encode($s['user']), [334], 'AUTH'); $cmd(base64_encode($pass), [235], 'AUTH');
        }
        if ($to) {
            $cmd('MAIL FROM:<' . $s['from'] . '>', [250], 'MAIL FROM');
            foreach ($to as $a) { $cmd('RCPT TO:<' . $a . '>', [250, 251], 'RCPT TO'); }
            $cmd('DATA', [354], 'DATA');
            $cmd(preg_replace('/^\./m', '..', $msg) . "\r\n.", [250], 'DATA');
        }
        try { fwrite($fp, "QUIT\r\n"); } catch (Throwable $_) {}
    } finally { fclose($fp); }
}

/** les adresses d'un foyer, vérifiées : invités de CETTE cousinade, cochés, pas une fiche confidentielle */
function svk_smtp_check_to(PDO $pdo, int $cid, array $to): array
{
    $ok = [];
    if (!db_table_exists($pdo, 'cousinade_guests')) { throw new LcndaBadInput(i18n_t('Cousinade introuvable.')); }
    $hasPriv = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='is_private'")->fetchColumn();
    $q = $pdo->prepare("SELECT g.id FROM cousinade_guests g LEFT JOIN persons p ON p.id=g.person_id WHERE g.cousinade_id=? AND g.deleted_at IS NULL AND g.invited=1 AND lower(trim(g.email))=lower(?)" . ($hasPriv ? ' AND COALESCE(p.is_private,0)=0' : ''));
    foreach ($to as $a) {
        $a = trim((string) $a);
        if (!filter_var($a, FILTER_VALIDATE_EMAIL) || preg_match('/[\r\n<>]/', $a)) { throw new LcndaBadInput(i18n_t('Adresse invalide : {a}', ['a' => svk_txt($a, 80)])); }
        $q->execute([$cid, $a]); if (!$q->fetchColumn()) { throw new LcndaBadInput(i18n_t('{a} n’est pas un invité de cette cousinade : rien n’est envoyé.', ['a' => svk_txt($a, 80)])); }
        $ok[] = $a;
    }
    return array_values(array_unique($ok));
}

function svk_smtp_send(PDO $pdo, array $d): array
{
    $o = svk_options($pdo); $s = $o['smtp'];
    [$ok, $miss] = svk_ready($pdo, 'smtp', $o);
    if (!$ok) { throw new LcndaBadInput(i18n_t('L’envoi est éteint : il manque {m}.', ['m' => implode(', ', $miss)])); }
    $subject = svk_txt($d['subject'] ?? '', 200); $body = mb_substr(str_replace("\0", '', (string) ($d['body'] ?? '')), 0, 20000);
    if ($subject === '' || trim($body) === '') { throw new LcndaBadInput(i18n_t('Il manque l’objet ou le texte.')); }
    $test = !empty($d['test']); $cid = (int) ($d['cousinade_id'] ?? 0); $foyer = svk_txt($d['foyer'] ?? '', 120);
    if ($test) { $to = [$s['from']]; $subject = '[' . i18n_t('Essai', [], 'test') . '] ' . $subject; }
    else {
        if (empty($d['living_ok'])) { throw new LcndaBadInput(i18n_t('Coche d’abord « J’envoie à des personnes vivantes ».')); }
        $to = svk_smtp_check_to($pdo, $cid, array_slice((array) ($d['to'] ?? []), 0, 10));
        if (!$to) { throw new LcndaBadInput(i18n_t('Aucune adresse.')); }
    }
    if (svk_sent_count($pdo, 'smtp', time() - 3600) >= $s['per_hour']) { throw new RuntimeException(i18n_t('Limite atteinte : {n} courriels par heure. Le reste partira plus tard.', ['n' => (string) $s['per_hour']])); }
    if (db_table_exists($pdo, 'svk_sent')) { $last = (int) $pdo->query("SELECT MAX(created_at) FROM svk_sent WHERE service='smtp'")->fetchColumn(); $wait = $last + 2 - time(); if ($wait > 0) { sleep(min(2, $wait)); } }
    $msg = svk_mail_build($s['from'], $s['from_name'], $to, $subject, $body);
    svk_smtp($s, (string) svk_get_key($pdo, 'smtp'), $to, $msg);
    svk_sent_ensure($pdo);
    $ref = $test ? 'test' : 'cous:' . $cid . ':' . $foyer;
    $pdo->prepare('INSERT INTO svk_sent(service, ref, target, ok, created_at) VALUES(?,?,?,?,?)')->execute(['smtp', $ref, hash('sha256', implode(',', $to)), 1, time()]);
    return ['sent' => true, 'to' => count($to), 'at' => time()];
}

/** le suivi « envoyé » d'une cousinade : [foyer => date] (lecture seule) */
function svk_smtp_sent(PDO $pdo, int $cid): array
{
    if (!db_table_exists($pdo, 'svk_sent')) { return ['sent' => (object) []]; }
    $q = $pdo->prepare("SELECT ref, MAX(created_at) FROM svk_sent WHERE service='smtp' AND ok=1 AND ref LIKE ? GROUP BY ref"); $q->execute(['cous:' . $cid . ':%']);
    $out = [];
    foreach ($q->fetchAll(PDO::FETCH_KEY_PAIR) as $ref => $t) { $out[substr((string) $ref, strlen('cous:' . $cid . ':'))] = (int) $t; }
    return ['sent' => $out ?: (object) []];
}

/* ═════════ 🧪 tests de la suite, aiguillage ═════════ */

function svk_test_b(PDO $pdo, string $id, array $o): array
{
    switch ($id) {
        case 'webdav': $c = svk_webdav_cfg($pdo, $o['backup']); $r = svk_dav($c, 'PROPFIND', $c['base'], ['headers' => ['Depth: 0'], 'timeout' => 15]);
            if (in_array($r['code'], [207, 404], true)) { return ['ok' => true, 'message' => $r['code'] === 404 ? i18n_t('Serveur joint ; le dossier sera créé à la première copie.') : i18n_t('Le stockage répond.')]; }
            return ['ok' => false, 'message' => svk_http_error($r['code'])];
        case 's3': $c = svk_s3_cfg($pdo, $o['backup']); svk_s3_list($c); return ['ok' => true, 'message' => i18n_t('Le stockage répond.')];
        case 'ntfy': $r = svk_notify($pdo, 'test', i18n_t('Essai de LCNDA : les messages arrivent bien.')); return ['ok' => $r['sent'], 'message' => $r['sent'] ? i18n_t('Message envoyé : regarde ton téléphone.') : i18n_t('Rien envoyé.')];
        case 'caldav': $c = $o['caldav']; $base = svk_user_url($c['url'], (bool) $c['private_ok']); if ($base === '') { throw new LcndaBadInput(i18n_t('Adresse CalDAV refusée.')); }
            $dc = ['host' => strtolower((string) parse_url($base, PHP_URL_HOST)), 'basic' => [$c['user'], (string) svk_get_key($pdo, 'caldav')], 'private_ok' => (bool) $c['private_ok']];
            $r = svk_dav($dc, 'PROPFIND', rtrim($base, '/') . '/', ['headers' => ['Depth: 0'], 'timeout' => 15]);
            return $r['code'] === 207 ? ['ok' => true, 'message' => i18n_t('L’agenda répond.')] : ['ok' => false, 'message' => svk_http_error($r['code'])];
        case 'smtp': svk_smtp($o['smtp'], (string) svk_get_key($pdo, 'smtp'), [], ''); return ['ok' => true, 'message' => i18n_t('Connexion et mot de passe acceptés (rien n’a été envoyé).')];
    }
    return ['ok' => false, 'message' => i18n_t('Service inconnu.')];
}

function svk_dispatch_b(PDO $pdo, string $op, array $d): array
{
    return match ($op) {
        'backup_now' => svk_backup_run($pdo, 'manual'),
        'backup_due' => svk_backup_due($pdo),
        'backup_secret' => ['secret' => svk_backup_secret($pdo)], // montrée seulement au propriétaire, à sa demande (POST)
        'notify' => svk_notify($pdo, svk_txt($d['event'] ?? '', 20), svk_txt($d['anon'] ?? '', 400), svk_txt($d['named'] ?? '', 400), array_map('intval', (array) ($d['person_ids'] ?? []))),
        'daily' => svk_daily($pdo),
        'caldav_sync' => svk_caldav_sync($pdo),
        'smtp_send' => svk_smtp_send($pdo, $d),
        'smtp_sent' => svk_smtp_sent($pdo, (int) ($d['cousinade_id'] ?? 0)),
        default => throw new LcndaBadInput('Demande inconnue.'),
    };
}
