<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 📤 Mon site web → « Publier en ligne » : Netlify (dépôt du .zip par leur API), GitHub Pages (un dépôt GitHub, branche
 * gh-pages) ou un hébergement FTP sécurisé (FTPS : FTP avec TLS, certificat vérifié). Interface : heritage-site-web.js.
 *
 * Sûreté :
 *  - tout passe par le serveur PHP ; le navigateur ne voit jamais les jetons ni les mots de passe (il sait seulement s'il y en a) ;
 *  - jetons et mots de passe sont gardés dans DATA_DIR/site-publish.json (droits 600), hors de la base : ils ne partent ni dans
 *    les sauvegardes de la base, ni dans les exports, ni dans le site ;
 *  - HTTPS seulement, vers api.netlify.com et api.github.com seulement ; pas de redirection suivie ; délais et tailles bornés ;
 *  - FTPS : chiffrement obligatoire (CURLUSESSL_ALL) et certificat du serveur vérifié ; le FTP en clair n'est pas proposé ;
 *  - 🗄️ WebDAV (https seulement ; le NAS de la maison avec la case « serveur de mon réseau ») et SFTP avec une clé : le mot de passe
 *    WebDAV et la clé SFTP sont rangés chiffrés dans « 🔑 Mes clés » (services site-webdav, site-sftp), jamais ici ; la clé du serveur
 *    SFTP est OBLIGATOIRE et vérifiée (fichier known_hosts temporaire) : un serveur inconnu est refusé ;
 *  - 🔁 seulement ce qui a changé : l'empreinte (SHA-256) de chaque fichier publié est gardée par destination ; à la
 *    republication, seuls les fichiers changés partent et ceux qui ont disparu sont effacés (Netlify : envoi par empreintes ;
 *    GitHub : un commit sur l'arbre d'avant) ; journal des publications et « ↶ revenir à la publication d'avant » (le site tel
 *    qu'il était, refabriqué : le filtre des personnes cachées s'applique de nouveau) — DATA_DIR/site-publish-journal/ ;
 *  - 🌐 nom de domaine : fichier CNAME ajouté pour GitHub Pages ;
 *  - mode consultation : refusé (écriture) ; jeton CSRF comme toute écriture.
 * Essais : LCNDA_PUBLISH_TEST_BASE=http://127.0.0.1:port remplace les deux services par un faux serveur local (tests/test-site-web.js).
 */

const PUB_ZIP_MAX = 50000000;   // octets du site envoyé
const PUB_FILES_MAX = 2000;
const PUB_PROVIDERS = ['netlify', 'github', 'ftps', 'webdav', 'sftp'];
const PUB_ANSWER_MAX = 4000000; // octets d'une réponse lue

function pub_path(): string
{
    return DATA_DIR . '/site-publish.json';
}

function pub_read(): array
{
    $raw = is_file(pub_path()) ? json_decode((string) @file_get_contents(pub_path()), true) : null;
    return is_array($raw) ? $raw : [];
}

function pub_write(array $data): void
{
    $file = pub_path();
    $part = $file . '.' . bin2hex(random_bytes(3)) . '.part'; // à côté puis renommé : disque plein, les réglages d'avant restent
    if (@file_put_contents($part, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX) === false || !@chmod($part, 0600) || !@rename($part, $file)) {
        @unlink($part);
        throw new RuntimeException('Impossible de garder les réglages de publication (dossier des données en lecture seule ?).');
    }
}

/** L'adresse de l'API d'un service (ou du faux serveur des essais) */
function pub_base(string $service): string
{
    $test = (string) getenv('LCNDA_PUBLISH_TEST_BASE');
    if ($test !== '' && preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $test)) { return $test . '/' . $service; }
    return ['netlify' => 'https://api.netlify.com/api/v1', 'github' => 'https://api.github.com'][$service] ?? throw new LcndaBadInput('Service inconnu.');
}

/** Une demande HTTPS bornée → ['code' => int, 'body' => string, 'json' => array|null] */
function pub_http(string $method, string $url, array $headers = [], ?string $body = null, int $timeout = 60): array
{
    $test = (string) getenv('LCNDA_PUBLISH_TEST_BASE');
    $isTest = $test !== '' && preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $test) && str_starts_with($url, $test . '/');
    if (!$isTest && !preg_match('#^https://(api\.netlify\.com|api\.github\.com)/#', $url)) { throw new LcndaBadInput('Adresse non permise.'); }
    if (!function_exists('curl_init')) { throw new RuntimeException('Publication impossible : l’extension PHP curl manque.'); }
    $ch = curl_init($url);
    $buf = '';
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => array_merge(['User-Agent: LCNDA (Mon site web)'], $headers),
        CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 12, CURLOPT_TIMEOUT => $timeout,
        CURLOPT_PROTOCOLS => $isTest ? CURLPROTO_HTTP : CURLPROTO_HTTPS, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$buf) { if (strlen($buf) + strlen($chunk) > PUB_ANSWER_MAX) { return 0; } $buf .= $chunk; return strlen($chunk); },
    ] + lcnda_curl_tls());
    if ($body !== null) { curl_setopt($ch, CURLOPT_POSTFIELDS, $body); }
    $ok = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $err = curl_errno($ch);
    curl_close($ch);
    if ($ok === false && $err !== 23) { // 23 : réponse trop grosse (coupée par nous)
        throw new RuntimeException($err === 28 ? 'Le service met trop de temps à répondre : réessaie dans un moment.' : 'Pas de réseau (ou le service ne répond pas) : vérifie ta connexion à internet, puis réessaie.');
    }
    $json = json_decode($buf, true);
    return ['code' => $code, 'body' => $buf, 'json' => is_array($json) ? $json : null];
}

/** Une erreur du service, dite simplement */
function pub_fail(array $r, string $service): never
{
    $msg = is_array($r['json']) ? (string) ($r['json']['message'] ?? $r['json']['error'] ?? '') : '';
    if ($r['code'] === 401) { throw new RuntimeException('Le jeton ' . ($service === 'github' ? 'GitHub' : 'Netlify') . ' est refusé : vérifie-le (il a peut-être expiré), ou crée-en un nouveau.'); }
    if ($r['code'] === 403) { throw new RuntimeException($service === 'github' ? 'GitHub refuse : le jeton doit avoir les droits « Contents » et « Pages » (lecture et écriture) sur ce dépôt.' : 'Netlify refuse : ce jeton n’a pas le droit de publier ce site.'); }
    if ($r['code'] === 429) { throw new RuntimeException('Le service demande de patienter (trop de demandes) : réessaie dans une minute.'); }
    throw new RuntimeException('Le service a répondu par une erreur (' . $r['code'] . ')' . ($msg !== '' ? ' : ' . mb_substr(safe_text($msg), 0, 200) : '') . '.');
}

function pub_ftps_ok(): bool
{
    return function_exists('curl_version') && in_array('ftps', (array) (curl_version()['protocols'] ?? []), true);
}

/** Ce que l'écran a le droit de savoir : s'il y a un jeton (jamais le jeton), où le site a été publié */
function website_publish_state(PDO $pdo, int $id): array
{
    $c = pub_read();
    $site = is_array($c['sites'][(string) $id] ?? null) ? $c['sites'][(string) $id] : [];
    $domain = '';
    try { [, $st] = website_load($pdo, $id); $domain = (string) ($st['avb']['domain'] ?? ''); } catch (Throwable $_) { $domain = ''; }
    $w = is_array($c['webdav'] ?? null) ? $c['webdav'] : []; $f = is_array($c['sftp'] ?? null) ? $c['sftp'] : [];
    return ['netlify' => ['has_token' => !empty($c['netlify']['token'])], 'github' => ['has_token' => !empty($c['github']['token'])],
        'webdav' => ['has' => !empty($w['url']), 'url' => (string) ($w['url'] ?? ''), 'user' => (string) ($w['user'] ?? ''), 'private_ok' => !empty($w['private_ok']), 'has_password' => pub_key($pdo, 'site-webdav') !== ''],
        'sftp' => ['available' => pub_sftp_ok(), 'has' => !empty($f['host']), 'host' => (string) ($f['host'] ?? ''), 'port' => (int) ($f['port'] ?? 22), 'user' => (string) ($f['user'] ?? ''), 'dir' => (string) ($f['dir'] ?? '/'),
            'hostkey' => (string) ($f['hostkey_type'] ?? ''), 'has_key' => pub_key($pdo, 'site-sftp') !== ''],
        'journal' => array_slice(array_reverse(pub_journal_read($id)['entries']), 0, 20), 'domain' => $domain,
        'ftps' => ['available' => pub_ftps_ok(), 'has' => !empty($c['ftps']['host']), 'host' => (string) ($c['ftps']['host'] ?? ''), 'port' => (int) ($c['ftps']['port'] ?? 21), 'user' => (string) ($c['ftps']['user'] ?? ''), 'dir' => (string) ($c['ftps']['dir'] ?? '/'), 'has_password' => !empty($c['ftps']['pass'])],
        'site' => ['netlify_url' => (string) ($site['netlify_url'] ?? ''), 'github_repo' => (string) ($site['github_repo'] ?? ''), 'github_branch' => (string) ($site['github_branch'] ?? 'gh-pages'), 'github_url' => (string) ($site['github_url'] ?? ''),
            'ftps_url' => (string) ($site['ftps_url'] ?? ''), 'last' => (string) ($site['last'] ?? ''), 'last_at' => (string) ($site['last_at'] ?? '')]];
}

/** Garder (ou oublier) un jeton ou un accès FTPS. Rien n'est renvoyé. */
function website_publish_settings(PDO $pdo, array $d): array
{
    $c = pub_read();
    $p = (string) ($d['provider'] ?? '');
    if (!in_array($p, PUB_PROVIDERS, true)) { throw new LcndaBadInput('Service inconnu.'); }
    if (!empty($d['forget'])) {
        unset($c[$p]); pub_write($c);
        if ($p === 'webdav' || $p === 'sftp') { pub_key_forget($pdo, 'site-' . $p); }
        return ['ok' => true, 'forgot' => $p];
    }
    if ($p === 'webdav') {
        $priv = !empty($d['private_ok']);
        $url = website_avb_https($d['url'] ?? '');
        if ($url === '') { throw new LcndaBadInput('L’adresse WebDAV doit commencer par https:// (exemple : https://nas.maison.example/remote.php/dav/files/moi/site/).'); }
        $user = mb_substr(trim((string) ($d['user'] ?? '')), 0, 120);
        if ($user === '' || preg_match('/[\x00-\x1f:]/', $user)) { throw new LcndaBadInput('Donne l’identifiant WebDAV.'); }
        $pass = (string) ($d['pass'] ?? '');
        if ($pass !== '') { pub_key_save($pdo, 'site-webdav', $pass); }
        elseif (pub_key($pdo, 'site-webdav') === '') { throw new LcndaBadInput('Donne le mot de passe WebDAV (un mot de passe d’application, si ton stockage en propose).'); }
        $c['webdav'] = ['url' => rtrim($url, '/') . '/', 'user' => $user, 'private_ok' => $priv];
        pub_write($c);
        return ['ok' => true];
    }
    if ($p === 'sftp') {
        if (!pub_sftp_ok()) { throw new RuntimeException('SFTP n’est pas disponible avec ce PHP (curl sans SFTP).'); }
        $host = strtolower(trim((string) ($d['host'] ?? '')));
        if (!preg_match('/^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/', $host) && !filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) { throw new LcndaBadInput('Le nom du serveur SFTP n’est pas bon (exemple : ssh.mon-hebergeur.fr).'); }
        $user = mb_substr(trim((string) ($d['user'] ?? '')), 0, 120);
        if ($user === '' || !preg_match('/^[A-Za-z0-9._@-]{1,120}$/', $user)) { throw new LcndaBadInput('Donne l’identifiant SFTP.'); }
        $dir = '/' . trim(preg_replace('#[^\w\-./]#u', '', (string) ($d['dir'] ?? '/')) ?? '', '/');
        if (str_contains($dir, '..')) { throw new LcndaBadInput('Dossier du site incorrect.'); }
        $old = is_array($c['sftp'] ?? null) ? $c['sftp'] : [];
        if (($old['host'] ?? '') !== $host || (int) ($old['port'] ?? 22) !== (max(1, min(65535, safe_int($d['port'] ?? 22) ?: 22)))) { unset($old['hostkey'], $old['hostkey_type']); } // un autre serveur : sa clé à lui
        $hk = trim((string) ($d['hostkey'] ?? ''));
        if ($hk !== '') {
            if (!preg_match('/(?:^|\s)(ssh-ed25519|ecdsa-sha2-nistp(?:256|384|521)|ssh-rsa)\s+([A-Za-z0-9+\/]{40,2000}={0,3})(?:\s|$)/', $hk, $m) || base64_decode($m[2], true) === false) { throw new LcndaBadInput('La clé du serveur doit ressembler à « ssh-ed25519 AAAA… » (ton hébergeur l’affiche ; ou : ssh-keyscan nom-du-serveur).'); }
            $old['hostkey_type'] = $m[1]; $old['hostkey'] = $m[2];
        }
        if (empty($old['hostkey'])) { throw new LcndaBadInput('Donne la clé publique du serveur : sans elle, impossible de savoir qu’on parle au bon serveur.'); }
        $key = str_replace("\r", '', trim((string) ($d['key'] ?? '')));
        if ($key !== '' && pub_key_encrypted($key)) { throw new LcndaBadInput('Cette clé est protégée par une phrase de passe : l’app ne peut pas l’ouvrir. Fais-en une sans phrase, réservée au site (ssh-keygen -t ed25519 -N "" -f cle-site), et donne sa partie publique (cle-site.pub) à ton hébergeur.'); }
        if ($key !== '') { pub_key_save($pdo, 'site-sftp', $key); }
        elseif (pub_key($pdo, 'site-sftp') === '') { throw new LcndaBadInput('Colle ta clé privée SFTP (elle sera rangée chiffrée dans 🔑 Mes clés).'); }
        $c['sftp'] = ['host' => $host, 'port' => max(1, min(65535, safe_int($d['port'] ?? 22) ?: 22)), 'user' => $user, 'dir' => $dir === '/' ? '/' : $dir . '/', 'hostkey_type' => $old['hostkey_type'], 'hostkey' => $old['hostkey']];
        pub_write($c);
        return ['ok' => true];
    }
    if ($p === 'ftps') {
        $host = strtolower(trim((string) ($d['host'] ?? '')));
        if (!preg_match('/^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/', $host)) { throw new LcndaBadInput('Le nom du serveur FTP n’est pas bon (exemple : ftp.mon-hebergeur.fr).'); }
        $user = mb_substr(trim((string) ($d['user'] ?? '')), 0, 120);
        if ($user === '' || preg_match('/[\x00-\x1f:@\/]/', $user)) { throw new LcndaBadInput('Donne l’identifiant FTP.'); }
        $dir = '/' . trim(preg_replace('#[^\w\-./]#u', '', (string) ($d['dir'] ?? '/')) ?? '', '/');
        if (str_contains($dir, '..')) { throw new LcndaBadInput('Dossier du site incorrect.'); }
        $pass = (string) ($d['pass'] ?? '');
        $c['ftps'] = ['host' => $host, 'port' => max(1, min(65535, safe_int($d['port'] ?? 21) ?: 21)), 'user' => $user, 'dir' => $dir === '/' ? '/' : $dir . '/', 'pass' => $pass !== '' ? mb_substr($pass, 0, 200) : (string) ($c['ftps']['pass'] ?? '')];
        if ($c['ftps']['pass'] === '') { throw new LcndaBadInput('Donne le mot de passe FTP.'); }
    } else {
        $tok = trim((string) ($d['token'] ?? ''));
        if (!preg_match('/^[A-Za-z0-9_\-.]{20,255}$/', $tok)) { throw new LcndaBadInput('Ce jeton n’a pas la bonne forme : copie-le en entier depuis ' . ($p === 'github' ? 'GitHub' : 'Netlify') . '.'); }
        $c[$p] = ['token' => $tok];
    }
    pub_write($c);
    return ['ok' => true];
}

/** Publier le site enregistré (ou, avec revert = n, le site tel qu'il était à la publication n du journal) */
function website_publish(PDO $pdo, array $d): array
{
    @set_time_limit(900);
    $id = safe_int($d['id'] ?? 0);
    $p = (string) ($d['provider'] ?? '');
    if (!in_array($p, PUB_PROVIDERS, true)) { throw new LcndaBadInput('Service inconnu.'); }
    if (!empty($d['token']) || ($p === 'ftps' && !empty($d['host'])) || ($p === 'webdav' && !empty($d['url'])) || ($p === 'sftp' && !empty($d['host']))) { website_publish_settings($pdo, $d); } // réglages envoyés en même temps : gardés d'abord
    $c = pub_read();
    [$row, $site] = website_load($pdo, $id);
    $revertOf = null;
    if (isset($d['revert'])) { // ↶ la publication d'avant : le site d'alors, revérifié et refabriqué (filtre des personnes cachées compris)
        $revertOf = safe_int($d['revert']);
        $snap = pub_journal_snapshot($id, $revertOf);
        if ($snap === null) { throw new LcndaBadInput('Cette publication n’est plus gardée : impossible d’y revenir.'); }
        [$site] = website_check($snap);
    }
    $b = website_build($pdo, $site, 'export');
    if (count($b['files']) > PUB_FILES_MAX) { throw new LcndaBadInput('Trop de fichiers pour une publication.'); }
    if (array_sum(array_map('strlen', $b['files'])) > PUB_ZIP_MAX) { throw new LcndaBadInput('Le site est trop lourd pour être publié d’un coup (plus de 50 Mo).'); }
    $files = $b['files']; unset($files['LISEZ-MOI.txt'], $files['LISEZ-MOI.html']); // le mode d'emploi du .zip n'est pas une page du site
    $out = website_redact($pdo, (string) $row['name'])[0]; // le nom du site devient celui d'un site ou d'un dépôt en ligne : sans le nom d'une personne cachée
    $mine = is_array($c['sites'][(string) $id] ?? null) ? $c['sites'][(string) $id] : [];
    $keep = static function (array $m) use ($id): void { $now = pub_read(); $now['sites'] = array_replace($now['sites'] ?? [], [(string) $id => $m]); pub_write($now); };
    $res = match ($p) { 'netlify' => pub_netlify($c, $mine, $files, $out), 'github' => pub_github($c, $mine, $files, $d, $out, (string) ($site['avb']['domain'] ?? '')),
        'ftps' => pub_ftps($c, $mine, $files, $keep), 'webdav' => pub_webdav($pdo, $c, $mine, $files, $keep), 'sftp' => pub_sftp($pdo, $c, $mine, $files, $keep) };
    $mine['last'] = $p; $mine['last_at'] = date('Y-m-d H:i:s');
    $c = array_replace(pub_read(), ['sites' => array_replace(pub_read()['sites'] ?? [], [(string) $id => $mine])]);
    pub_write($c);
    $entry = pub_journal_add($id, ['provider' => $p, 'url' => $res['url'], 'where' => $res['where'], 'total' => count($files), 'sent' => $res['sent'], 'removed' => $res['removed'], 'revert_of' => $revertOf], $site);
    log_change($pdo, 'meta', 0, 'update', 'Site web publié (' . $p . ($revertOf !== null ? ', retour à une publication d’avant' : '') . ') : ' . $row['name']);
    return ['ok' => true, 'url' => $res['url'], 'provider' => $p, 'files' => count($files), 'sent' => $res['sent'], 'removed' => $res['removed'], 'unchanged' => count($files) - $res['sent'], 'journal' => $entry,
        'av_note' => (string) ($b['summary']['av_note'] ?? ''), 'av_ffmpeg' => !empty($b['summary']['av_ffmpeg'])]; // 🎬 🎧 vidéos et sons partis avec leurs infos cachées : dit
}

/* ═════════ 🔁 seulement ce qui a changé ═════════ */
/** l'empreinte de chaque fichier (SHA-256) */
function pub_manifest(array $files): array
{
    $m = [];
    foreach ($files as $path => $bytes) { $m[(string) $path] = hash('sha256', (string) $bytes); }
    ksort($m);
    return $m;
}
/** [changés ou nouveaux, disparus] entre l'empreinte d'avant (null : première fois, tout part) et celle d'aujourd'hui */
function pub_diff(?array $old, array $new): array
{
    if ($old === null) { return [array_keys($new), []]; }
    $changed = [];
    foreach ($new as $path => $h) { if (($old[$path] ?? null) !== $h) { $changed[] = (string) $path; } }
    $removed = array_values(array_map('strval', array_keys(array_diff_key($old, $new))));
    return [$changed, $removed];
}
/** la destination (une empreinte gardée par destination) → [empreinte d'avant, changés, disparus, empreinte d'aujourd'hui] */
function pub_plan(array $mine, string $target, array $files): array
{
    $new = pub_manifest($files);
    $old = is_array($mine['manifest'][$target] ?? null) ? $mine['manifest'][$target] : null;
    [$ch, $rm] = pub_diff($old, $new);
    return [$old, $ch, $rm, $new];
}

/** La clé d'une destination où l'on envoie fichier par fichier : l'identifiant en fait partie (deux comptes d'un même hébergeur n'ont pas le même dossier). Rangée sans lui par une version d'avant : tout repart une fois. */
function pub_account(array &$mine, string $kind, string $user, string $where): string
{
    $key = $kind . ':' . $user . '@' . $where; $before = $kind . ':' . $where;
    if (!isset($mine['manifest'][$key]) && is_array($mine['manifest'][$before] ?? null)) { $mine['manifest'][$key] = array_fill_keys(array_keys($mine['manifest'][$before]), ''); unset($mine['manifest'][$before]); }
    return $key;
}
/** Avant un envoi fichier par fichier : ce qui va partir est noté d'avance (empreinte vide). Une publication coupée n'oublie donc rien
 *  de ce qui est peut-être déjà en ligne : la suivante le renvoie, ou l'efface s'il n'est plus dans le site. */
function pub_pending(array &$mine, string $key, ?array $old, array $changed, callable $keep): void
{
    if (!$changed) { return; }
    $mine['manifest'][$key] = array_fill_keys($changed, '') + ($old ?? []);
    $keep($mine);
}

/* ═════════ journal des publications (sans aucun secret) ═════════ */
function pub_journal_dir(): string { return DATA_DIR . '/site-publish-journal'; }
function pub_journal_read(int $id): array
{
    $f = pub_journal_dir() . '/' . $id . '.json';
    $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($j) && is_array($j['entries'] ?? null) ? $j : ['entries' => [], 'n' => 0];
}
function pub_journal_add(int $id, array $e, array $site): array
{
    $dir = pub_journal_dir();
    if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    $j = pub_journal_read($id);
    $n = (int) ($j['n'] ?? 0) + 1;
    $e = ['n' => $n, 'at' => date('Y-m-d H:i:s')] + $e;
    $e['snap'] = @file_put_contents($dir . '/' . $id . '-' . $n . '.json', json_encode($site, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX) !== false;
    $j['n'] = $n; $j['entries'][] = $e; $j['entries'] = array_slice($j['entries'], -40);
    // les sites d'alors : les 8 dernières publications seulement
    $keep = array_slice(array_column($j['entries'], 'n'), -8);
    foreach ($j['entries'] as &$x) { if (!in_array($x['n'], $keep, true) && !empty($x['snap'])) { @unlink($dir . '/' . $id . '-' . $x['n'] . '.json'); $x['snap'] = false; } }
    unset($x);
    @file_put_contents($dir . '/' . $id . '.json', json_encode($j, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT), LOCK_EX);
    return $e;
}
function pub_journal_snapshot(int $id, int $n): ?array
{
    $f = pub_journal_dir() . '/' . $id . '-' . $n . '.json';
    $j = is_file($f) ? json_decode((string) @file_get_contents($f), true) : null;
    return is_array($j) ? $j : null;
}

/* ═════════ les clés (🔑 Mes clés) ═════════ */
function pub_key(PDO $pdo, string $svc): string
{
    if (!function_exists('mes_cles_get')) { require_once __DIR__ . '/mes_cles.php'; }
    return mes_cles_get($svc, $pdo);
}
function pub_key_save(PDO $pdo, string $svc, string $key): void
{
    if (!function_exists('mes_cles_write')) { require_once __DIR__ . '/mes_cles.php'; }
    mes_cles_write($pdo, ['op' => 'save', 'service' => $svc, 'key' => $key]);
}
function pub_key_forget(PDO $pdo, string $svc): void
{
    if (!function_exists('mes_cles_write')) { require_once __DIR__ . '/mes_cles.php'; }
    try { mes_cles_write($pdo, ['op' => 'forget', 'id' => 's_' . $svc]); } catch (Throwable $_) { /* déjà oubliée */ }
}
/** une clé privée protégée par une phrase de passe (PEM « ENCRYPTED », ou format OpenSSH dont le chiffre n'est pas « none ») : curl ne peut pas l'ouvrir ici */
function pub_key_encrypted(string $pem): bool
{
    if (str_contains($pem, 'ENCRYPTED')) { return true; } // « Proc-Type: 4,ENCRYPTED » ou « BEGIN ENCRYPTED PRIVATE KEY »
    if (preg_match('/-----BEGIN OPENSSH PRIVATE KEY-----(.+?)-----END OPENSSH PRIVATE KEY-----/s', $pem, $m)) {
        $bin = base64_decode((string) preg_replace('/\s+/', '', $m[1]), true);
        if (is_string($bin) && strlen($bin) >= 19 && str_starts_with($bin, "openssh-key-v1\0")) {
            $n = (int) unpack('N', substr($bin, 15, 4))[1];
            return $n > 0 && $n < 64 && substr($bin, 19, $n) !== 'none';
        }
    }
    return false;
}
function pub_sftp_ok(): bool
{
    return function_exists('curl_version') && in_array('sftp', (array) (curl_version()['protocols'] ?? []), true) && defined('CURLOPT_SSH_KNOWNHOSTS');
}
/** un message avec des valeurs, traduit avant d'y mettre les valeurs (json_response ne retrouverait plus le texte) */
function pub_t(string $fr, array $vars): string
{
    if (function_exists('i18n_t')) { return i18n_t($fr, $vars); }
    return (string) preg_replace_callback('/\{([a-z_]+)\}/', static fn($m) => (string) ($vars[$m[1]] ?? $m[0]), $fr);
}
function pub_enc_path(string $path): string { return implode('/', array_map('rawurlencode', explode('/', $path))); }

/* ═════════ les services ═════════ */
function pub_netlify(array $c, array &$mine, array $files, string $name): array
{
    $tok = (string) ($c['netlify']['token'] ?? '');
    if ($tok === '') { throw new LcndaBadInput('Colle d’abord ton jeton Netlify.'); }
    $h = ['Authorization: Bearer ' . $tok];
    // 🔁 déjà publié ici : envoi par empreintes (Netlify ne demande que les fichiers qu'il n'a pas) ; refusé : le .zip entier
    if (!empty($mine['netlify_site_id']) && preg_match('/^[A-Za-z0-9\-]{6,64}$/', (string) $mine['netlify_site_id'])) {
        [$old, $ch, $rm, $new] = pub_plan($mine, 'netlify:' . $mine['netlify_site_id'], $files);
        if ($old !== null) {
            $digest = []; foreach ($files as $path => $bytes) { $digest['/' . $path] = sha1((string) $bytes); }
            $r = pub_http('POST', pub_base('netlify') . '/sites/' . $mine['netlify_site_id'] . '/deploys', array_merge($h, ['Content-Type: application/json']), json_encode(['files' => $digest], JSON_UNESCAPED_SLASHES), 120);
            $did = (string) ($r['json']['id'] ?? '');
            if ($r['code'] < 300 && preg_match('/^[A-Za-z0-9\-]{1,64}$/', $did)) {
                $need = array_flip(array_map('strval', (array) ($r['json']['required'] ?? []))); $sent = 0;
                foreach ($files as $path => $bytes) {
                    $s1 = sha1((string) $bytes); if (!isset($need[$s1])) { continue; }
                    unset($need[$s1]);
                    $u = pub_http('PUT', pub_base('netlify') . '/deploys/' . $did . '/files/' . pub_enc_path((string) $path), array_merge($h, ['Content-Type: application/octet-stream']), (string) $bytes, 120);
                    if ($u['code'] >= 300) { pub_fail($u, 'netlify'); }
                    $sent++;
                }
                $mine['manifest']['netlify:' . $mine['netlify_site_id']] = $new;
                return ['url' => (string) ($mine['netlify_url'] ?? ''), 'where' => (string) ($mine['netlify_url'] ?? ''), 'sent' => $sent, 'removed' => count($rm)];
            }
            if ($r['code'] === 401 || $r['code'] === 403) { pub_fail($r, 'netlify'); }
        }
    }
    $zipFile = tempnam(sys_get_temp_dir(), 'pub');
    $zip = new ZipArchive();
    if ($zip->open($zipFile, ZipArchive::OVERWRITE) !== true) { throw new RuntimeException('Impossible de préparer le site.'); }
    foreach ($files as $path => $bytes) { $zip->addFromString($path, $bytes); }
    if (!@$zip->close()) { @unlink($zipFile); throw new RuntimeException('Impossible de préparer le site.'); } // disque plein : jamais un site vide en ligne
    $bytes = (string) file_get_contents($zipFile); @unlink($zipFile);
    for ($try = 0; $try < 2; $try++) {
        if (empty($mine['netlify_site_id'])) {
            $r = pub_http('POST', pub_base('netlify') . '/sites', array_merge($h, ['Content-Type: application/json']), json_encode(new stdClass()), 40);
            if ($r['code'] >= 300 || empty($r['json']['id'])) { pub_fail($r, 'netlify'); }
            $mine['netlify_site_id'] = (string) $r['json']['id'];
            $mine['netlify_url'] = (string) ($r['json']['ssl_url'] ?? $r['json']['url'] ?? '');
        }
        if (!preg_match('/^[A-Za-z0-9\-]{6,64}$/', $mine['netlify_site_id'])) { throw new RuntimeException('Réponse de Netlify illisible.'); }
        $r = pub_http('POST', pub_base('netlify') . '/sites/' . $mine['netlify_site_id'] . '/deploys', array_merge($h, ['Content-Type: application/zip']), $bytes, 300);
        if ($r['code'] === 404 && $try === 0) { unset($mine['netlify_site_id'], $mine['netlify_url']); continue; } // le site a été supprimé chez Netlify : on en refait un
        if ($r['code'] >= 300) { pub_fail($r, 'netlify'); }
        $u = (string) ($r['json']['ssl_url'] ?? $r['json']['url'] ?? $mine['netlify_url'] ?? '');
        if ($u !== '' && preg_match('#^https://[\w.\-]+(/.*)?$#', $u)) { $mine['netlify_url'] = $u; }
        $key = 'netlify:' . $mine['netlify_site_id'];
        [, , $rm, $new] = pub_plan($mine, $key, $files);
        $mine['manifest'][$key] = $new;
        return ['url' => (string) ($mine['netlify_url'] ?? ''), 'where' => (string) ($mine['netlify_url'] ?? ''), 'sent' => count($files), 'removed' => count($rm)];
    }
    throw new RuntimeException('Netlify n’a pas pu recevoir le site.');
}

function pub_github(array $c, array &$mine, array $files, array $d, string $name, string $domain = ''): array
{
    $tok = (string) ($c['github']['token'] ?? '');
    if ($tok === '') { throw new LcndaBadInput('Colle d’abord ton jeton GitHub.'); }
    $h = ['Authorization: Bearer ' . $tok, 'Accept: application/vnd.github+json', 'X-GitHub-Api-Version: 2022-11-28', 'Content-Type: application/json'];
    $api = pub_base('github');
    $j = static function (string $m, string $path, $body = null, array $ok = [200, 201]) use ($api, $h) {
        $r = pub_http($m, $api . $path, $h, $body === null ? null : json_encode($body, JSON_UNESCAPED_SLASHES), 60);
        if (!in_array($r['code'], $ok, true)) { pub_fail($r, 'github'); }
        return $r;
    };
    $me = $j('GET', '/user')['json'] ?? [];
    $login = (string) ($me['login'] ?? '');
    if (!preg_match('/^[A-Za-z0-9\-]{1,39}$/', $login)) { throw new RuntimeException('Réponse de GitHub illisible.'); }
    $repo = trim((string) ($d['repo'] ?? $mine['github_repo'] ?? ''));
    if ($repo === '') { $repo = website_slug($name); }
    if (!str_contains($repo, '/')) { $repo = $login . '/' . $repo; }
    if (!preg_match('#^[A-Za-z0-9\-]{1,39}/[A-Za-z0-9_.\-]{1,100}$#', $repo)) { throw new LcndaBadInput('Le dépôt GitHub doit s’écrire « nom » ou « compte/nom ».'); }
    $branch = (string) ($d['branch'] ?? $mine['github_branch'] ?? 'gh-pages');
    if (!preg_match('#^[A-Za-z0-9_.\-/]{1,60}$#', $branch) || str_contains($branch, '..')) { $branch = 'gh-pages'; }
    [$owner, $rname] = explode('/', $repo, 2);
    $r = pub_http('GET', $api . '/repos/' . $repo, $h, null, 30);
    if ($r['code'] === 404) {
        if (strcasecmp($owner, $login) !== 0) { throw new RuntimeException("Le dépôt {$repo} n’existe pas (ou le jeton ne le voit pas)."); }
        $j('POST', '/user/repos', ['name' => $rname, 'auto_init' => true, 'description' => 'Site fait avec LCNDA'], [201]);
    } elseif ($r['code'] !== 200) { pub_fail($r, 'github'); }
    // les fichiers → un arbre → un commit sur la branche (créée si besoin) ; .nojekyll : GitHub sert les fichiers tels quels ; CNAME : ton nom de domaine
    $files['.nojekyll'] = '';
    if ($domain !== '') { $files['CNAME'] = $domain . "\n"; }
    $key = 'github:' . strtolower($repo) . '#' . $branch;
    [$old, $changed, $removed, $new] = pub_plan($mine, $key, $files);
    $ref = pub_http('GET', $api . "/repos/{$repo}/git/ref/heads/" . $branch, $h, null, 30);
    $parent = $ref['code'] === 200 ? (string) ($ref['json']['object']['sha'] ?? '') : '';
    $baseTree = '';
    if ($old !== null && $parent !== '') { // 🔁 seulement ce qui a changé, posé sur l'arbre du commit d'avant
        $pc = pub_http('GET', $api . "/repos/{$repo}/git/commits/" . $parent, $h, null, 30);
        $baseTree = $pc['code'] === 200 && preg_match('/^[0-9a-f]{40,64}$/', (string) ($pc['json']['tree']['sha'] ?? '')) ? (string) $pc['json']['tree']['sha'] : '';
    }
    if ($baseTree === '') { $changed = array_map('strval', array_keys($files)); $removed = []; }
    $tree = [];
    foreach ($changed as $path) {
        $blob = $j('POST', "/repos/{$repo}/git/blobs", ['content' => base64_encode((string) $files[$path]), 'encoding' => 'base64'], [201])['json'];
        if (!preg_match('/^[0-9a-f]{40,64}$/', (string) ($blob['sha'] ?? ''))) { throw new RuntimeException('Réponse de GitHub illisible.'); }
        $tree[] = ['path' => $path, 'mode' => '100644', 'type' => 'blob', 'sha' => $blob['sha']];
    }
    foreach ($removed as $path) { $tree[] = ['path' => $path, 'mode' => '100644', 'type' => 'blob', 'sha' => null]; }
    if ($baseTree !== '' && !$tree) { // rien n'a changé : pas de commit vide
        $mine['manifest'][$key] = $new;
        return ['url' => (string) ($mine['github_url'] ?? ''), 'where' => $repo, 'sent' => 0, 'removed' => 0];
    }
    $t = $j('POST', "/repos/{$repo}/git/trees", ['tree' => $tree] + ($baseTree !== '' ? ['base_tree' => $baseTree] : []), [201])['json'];
    $commit = $j('POST', "/repos/{$repo}/git/commits", ['message' => 'Site mis à jour avec LCNDA (' . date_ici('d/m/Y H:i') . ')', 'tree' => (string) ($t['sha'] ?? ''), 'parents' => $parent !== '' ? [$parent] : []], [201])['json'];
    if ($parent !== '') { $j('PATCH', "/repos/{$repo}/git/refs/heads/" . $branch, ['sha' => $commit['sha'] ?? '', 'force' => true]); }
    else { $j('POST', "/repos/{$repo}/git/refs", ['ref' => 'refs/heads/' . $branch, 'sha' => $commit['sha'] ?? ''], [201]); }
    // GitHub Pages : allumé sur cette branche (déjà allumé : 409, on continue)
    $pg = pub_http('POST', $api . "/repos/{$repo}/pages", $h, json_encode(['source' => ['branch' => $branch, 'path' => '/']]), 30);
    if (!in_array($pg['code'], [201, 409, 422], true)) { pub_fail($pg, 'github'); }
    $info = pub_http('GET', $api . "/repos/{$repo}/pages", $h, null, 30);
    $url = (string) ($info['json']['html_url'] ?? '');
    if (!preg_match('#^https://[\w.\-]+(/.*)?$#', $url)) { $url = strcasecmp($rname, $owner . '.github.io') === 0 ? "https://{$rname}/" : 'https://' . strtolower($owner) . ".github.io/{$rname}/"; }
    $mine['github_repo'] = $repo; $mine['github_branch'] = $branch; $mine['github_url'] = $url; $mine['manifest'][$key] = $new;
    return ['url' => $url, 'where' => $repo, 'sent' => count($changed), 'removed' => count($removed)];
}

function pub_ftps(array $c, array &$mine, array $files, callable $keep): array
{
    if (!pub_ftps_ok()) { throw new RuntimeException('Le FTP sécurisé n’est pas disponible avec ce PHP (curl sans FTPS).'); }
    $f = $c['ftps'] ?? null;
    if (!is_array($f) || empty($f['host']) || empty($f['pass'])) { throw new LcndaBadInput('Donne d’abord le serveur, l’identifiant et le mot de passe FTP.'); }
    $key = pub_account($mine, 'ftps', (string) $f['user'], $f['host'] . ':' . (int) $f['port'] . $f['dir']);
    [$old, $changed, $removed, $new] = pub_plan($mine, $key, $files);
    pub_pending($mine, $key, $old, $changed, $keep);
    $opts = [CURLOPT_USERPWD => $f['user'] . ':' . $f['pass'], CURLOPT_USE_SSL => CURLUSESSL_ALL, CURLOPT_FTPSSLAUTH => CURLFTPAUTH_TLS, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
        CURLOPT_PROTOCOLS => CURLPROTO_FTP | CURLPROTO_FTPS, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 120, CURLOPT_RETURNTRANSFER => true] + lcnda_curl_tls();
    $fail = static function (int $err, string $msg): never {
        if (in_array($err, [6, 7, 28], true)) { throw new RuntimeException('Le serveur FTP ne répond pas : vérifie son nom et ta connexion.'); }
        if ($err === 67) { throw new RuntimeException('Le serveur FTP refuse l’identifiant ou le mot de passe.'); }
        if (in_array($err, [35, 51, 60, 64], true)) { throw new RuntimeException('Le serveur FTP n’a pas de connexion chiffrée valable (TLS) : par sûreté, rien n’est envoyé en clair.'); }
        throw new RuntimeException('Envoi FTP impossible : ' . mb_substr($msg, 0, 160));
    };
    foreach ($changed as $path) {
        $bytes = (string) $files[$path];
        $ch = curl_init('ftp://' . $f['host'] . ':' . (int) $f['port'] . $f['dir'] . pub_enc_path($path));
        $in = fopen('php://temp', 'w+b'); fwrite($in, $bytes); rewind($in);
        curl_setopt_array($ch, $opts + [CURLOPT_UPLOAD => true, CURLOPT_INFILE => $in, CURLOPT_INFILESIZE => strlen($bytes), CURLOPT_FTP_CREATE_MISSING_DIRS => CURLFTP_CREATE_DIR]);
        $ok = curl_exec($ch); $err = curl_errno($ch); $msg = curl_error($ch); curl_close($ch); fclose($in);
        if ($ok === false) { $fail($err, $msg); }
    }
    if ($removed) { // les fichiers disparus du site : effacés (« * » : un fichier déjà absent n'arrête rien)
        foreach (array_chunk($removed, 50) as $part) {
            $ch = curl_init('ftp://' . $f['host'] . ':' . (int) $f['port'] . $f['dir']);
            curl_setopt_array($ch, $opts + [CURLOPT_NOBODY => true, CURLOPT_QUOTE => array_map(static fn($p) => '*DELE ' . $f['dir'] . $p, $part)]);
            $ok = curl_exec($ch); $err = curl_errno($ch); $msg = curl_error($ch); curl_close($ch);
            if ($ok === false && $err !== 21) { $fail($err, $msg); }
        }
    }
    $mine['ftps_url'] = 'ftp://' . $f['host'] . $f['dir']; $mine['manifest'][$key] = $new;
    return ['url' => '', 'where' => $f['host'] . $f['dir'], 'sent' => count($changed), 'removed' => count($removed)];
}

/** 🗄️ WebDAV (https ; le NAS de la maison avec « serveur de mon réseau ») : PUT, MKCOL, DELETE par lib/services_cle_net.php (anti-SSRF) */
function pub_webdav(PDO $pdo, array $c, array &$mine, array $files, callable $keep): array
{
    $w = $c['webdav'] ?? null;
    if (!is_array($w) || empty($w['url'])) { throw new LcndaBadInput('Donne d’abord l’adresse WebDAV, l’identifiant et le mot de passe.'); }
    $pass = pub_key($pdo, 'site-webdav');
    if ($pass === '') { throw new LcndaBadInput('Le mot de passe WebDAV manque (🔑 Mes clés) : retape-le.'); }
    if (!function_exists('svk_http')) { require_once __DIR__ . '/services_cle_net.php'; }
    $base = (string) $w['url']; $host = strtolower((string) parse_url($base, PHP_URL_HOST));
    $key = pub_account($mine, 'webdav', (string) $w['user'], $base);
    [$old, $changed, $removed, $new] = pub_plan($mine, $key, $files);
    pub_pending($mine, $key, $old, $changed, $keep);
    $dav = static function (string $method, string $path, ?string $body = null) use ($base, $host, $w, $pass): int {
        $o = ['method' => $method, 'url' => $base . pub_enc_path($path), 'hosts' => [$host], 'private_ok' => !empty($w['private_ok']), 'basic' => [(string) $w['user'], $pass], 'max' => 1024 * 1024, 'timeout' => 120];
        if ($body !== null) { $o['body'] = $body; $o['headers'] = ['Content-Type: application/octet-stream']; }
        $r = svk_http($o); return svk_web_page($r) ? 0 : (int) $r['code']; // 0 : une page web au lieu du dossier WebDAV (mauvaise adresse)
    };
    $made = [];
    foreach ($changed as $path) {
        $parts = explode('/', $path); array_pop($parts); $acc = '';
        foreach ($parts as $dir) { $acc .= $dir . '/'; if (!isset($made[$acc])) { $made[$acc] = true; $dav('MKCOL', $acc); } } // 405 : le dossier existe déjà
        $code = $dav('PUT', $path, (string) $files[$path]);
        if ($code === 401 || $code === 403) { throw new RuntimeException('Le serveur WebDAV refuse l’identifiant ou le mot de passe.'); }
        if ($code === 0) { throw new RuntimeException(svk_http_error(200)); }
        if ($code < 200 || $code >= 300) { throw new RuntimeException(pub_t('Le serveur WebDAV n’a pas pris « {f} » (erreur {code}).', ['f' => $path, 'code' => $code])); }
    }
    $left = [];
    foreach ($removed as $path) { $code = $dav('DELETE', $path); if (($code < 200 || $code >= 300) && $code !== 404 && $code !== 410) { $left[$path] = $code; } } // 404, 410 : déjà absent
    if ($left) { // le serveur ne l'a pas effacé : encore en ligne ; on le dit, et la prochaine publication réessaie
        $mine['manifest'][$key] = $new + array_fill_keys(array_keys($left), ''); $keep($mine);
        throw new RuntimeException(pub_t('Le serveur WebDAV n’a pas effacé « {f} » (erreur {code}) : ce fichier est encore en ligne. Publie de nouveau pour réessayer.', ['f' => (string) array_key_first($left), 'code' => reset($left)]));
    }
    $mine['webdav_url'] = $base; $mine['manifest'][$key] = $new;
    return ['url' => '', 'where' => $host, 'sent' => count($changed), 'removed' => count($removed)];
}

/** 🗄️ SFTP avec une clé : la clé du serveur vérifiée (known_hosts temporaire), la clé privée dans un fichier temporaire (0600) effacé aussitôt */
function pub_sftp(PDO $pdo, array $c, array &$mine, array $files, callable $keep): array
{
    if (!pub_sftp_ok()) { throw new RuntimeException('SFTP n’est pas disponible avec ce PHP (curl sans SFTP).'); }
    $f = $c['sftp'] ?? null;
    if (!is_array($f) || empty($f['host']) || empty($f['hostkey'])) { throw new LcndaBadInput('Donne d’abord le serveur SFTP, l’identifiant et la clé du serveur.'); }
    $pk = pub_key($pdo, 'site-sftp');
    if ($pk === '') { throw new LcndaBadInput('La clé SFTP manque (🔑 Mes clés) : colle-la de nouveau.'); }
    $key = pub_account($mine, 'sftp', (string) $f['user'], $f['host'] . ':' . (int) $f['port'] . $f['dir']);
    [$before, $changed, $removed, $new] = pub_plan($mine, $key, $files);
    pub_pending($mine, $key, $before, $changed, $keep);
    $old = umask(0077);
    $kf = tempnam(sys_get_temp_dir(), 'lck'); $hf = tempnam(sys_get_temp_dir(), 'lch');
    umask($old);
    try {
        @chmod($kf, 0600); @chmod($hf, 0600);
        file_put_contents($kf, rtrim($pk) . "\n");
        $hostId = (int) $f['port'] === 22 ? $f['host'] : '[' . $f['host'] . ']:' . (int) $f['port'];
        file_put_contents($hf, $hostId . ' ' . $f['hostkey_type'] . ' ' . $f['hostkey'] . "\n");
        $root = 'sftp://' . $f['host'] . ':' . (int) $f['port'];
        $opts = [CURLOPT_USERNAME => (string) $f['user'], CURLOPT_SSH_AUTH_TYPES => CURLSSH_AUTH_PUBLICKEY, CURLOPT_SSH_PRIVATE_KEYFILE => $kf, CURLOPT_SSH_KNOWNHOSTS => $hf,
            CURLOPT_PROTOCOLS => CURLPROTO_SFTP, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 120, CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*'];
        $fail = static function (int $err): never {
            if (in_array($err, [6, 7, 28], true)) { throw new RuntimeException('Le serveur SFTP ne répond pas : vérifie son nom, son port et ta connexion.'); }
            if ($err === 60 || $err === 51) { throw new RuntimeException('La clé du serveur SFTP ne correspond pas à celle que tu as donnée : par sûreté, rien n’est envoyé.'); }
            if ($err === 67) { throw new RuntimeException('Le serveur SFTP refuse la clé (vérifie l’identifiant, et que la clé publique est bien chez l’hébergeur).'); }
            throw new RuntimeException(pub_t('Envoi SFTP impossible (erreur {code}).', ['code' => $err]));
        };
        foreach ($changed as $path) {
            $bytes = (string) $files[$path];
            $ch = curl_init($root . $f['dir'] . pub_enc_path($path));
            $in = fopen('php://temp', 'w+b'); fwrite($in, $bytes); rewind($in);
            curl_setopt_array($ch, $opts + [CURLOPT_UPLOAD => true, CURLOPT_INFILE => $in, CURLOPT_INFILESIZE => strlen($bytes), CURLOPT_FTP_CREATE_MISSING_DIRS => CURLFTP_CREATE_DIR]);
            $ok = curl_exec($ch); $err = curl_errno($ch); curl_close($ch); fclose($in);
            if ($ok === false) { $fail($err); }
        }
        foreach (array_chunk($removed, 200) as $part) {
            $ch = curl_init($root . '/');
            curl_setopt_array($ch, $opts + [CURLOPT_NOBODY => true, CURLOPT_QUOTE => array_map(static fn($p) => '*rm "' . $f['dir'] . $p . '"', $part)]);
            $ok = curl_exec($ch); $err = curl_errno($ch); curl_close($ch);
            if ($ok === false && $err !== 21) { $fail($err); }
        }
    } finally {
        @unlink($kf); @unlink($hf);
    }
    $mine['sftp_url'] = 'sftp://' . $f['host'] . $f['dir']; $mine['manifest'][$key] = $new;
    return ['url' => '', 'where' => $f['host'] . $f['dir'], 'sent' => count($changed), 'removed' => count($removed)];
}
