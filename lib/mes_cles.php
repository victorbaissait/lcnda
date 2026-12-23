<?php
declare(strict_types=1);

/**
 * 🔑 Mes clés (Réglages → Cartes → Fonds de cartes → « ⚙️ Réglages avancés ▸ » → « 🔑 Mes clés ») — LE seul endroit des clés
 * personnelles de l'app : jetons des imports (Discogs, TMDb), Europeana et xeno-canto (Sons et enfance), NARA (archives des
 * États-Unis), un fond de carte avec sa clé, une source de vols qui en demanderait une. Éteint au départ : rien n'existe tant
 * qu'on n'a pas ajouté une clé soi-même. Les fonds et sources par défaut restent libres et sans clé.
 *
 * Où la clé est gardée :
 *  - dans la table mes_cles de la base, CHIFFRÉE (XChaCha20-Poly1305, libsodium) avec une clé locale qui n'est PAS dans la base :
 *      · application de bureau : la clé locale est elle-même gardée par le trousseau du système (Electron safeStorage :
 *        electron/main.js la déchiffre au lancement et la donne à PHP par LCNDA_KEYRING_KEY, jamais écrite en clair) ;
 *      · navigateur (serveur PHP seul) : le fichier SHARED_DATA_DIR/.mes-cles.key (droits 600), à côté des bases, jamais dans
 *        une sauvegarde de la base ni dans un export ;
 *    une base copiée ailleurs (sauvegarde, colis, autre ordinateur) n'emporte donc qu'un texte chiffré illisible ;
 *  - la clé n'est JAMAIS renvoyée au navigateur : il reçoit seulement « il y en a une » et ses 4 derniers signes (•••• ab12) ;
 *  - les tuiles d'un fond avec clé passent par le relais en lecture seule api.php?action=mes_cles_tile, qui ajoute la clé
 *    lui-même : seulement vers l'hôte de l'adresse enregistrée, en http/https, jamais une adresse privée (anti-SSRF, adresse
 *    IP vérifiée puis imposée à curl), sans redirection, taille et délai bornés, cache disque de 7 jours ;
 *    il ne sert qu'une <img> de la page (Sec-Fetch-Dest: image, mode no-cors) : une carte exportée (qui lit les tuiles avec
 *    fetch ou crossOrigin) ne l'obtient pas et reprend le fond libre ;
 *  - appareil invité, mode consultation, kiosque : ni liste, ni tuile, ni écriture.
 * Les journaux ne voient jamais la clé (les messages d'erreur sont nettoyés).
 *
 *   GET  api.php?action=mes_cles                → {services, items: [{id, service, label, url_tpl, host, attribution, hint, readable}], protection}
 *   GET  api.php?action=mes_cles_tile&id=&z=&x=&y= → l'image de la tuile (ou 403 / 404 / 502)
 *   POST api.php?action=mes_cles_write {op: save | forget | restore | migrate | try}
 * Les autres fichiers PHP lisent une clé avec mes_cles_get('discogs') (artist_catalog.php, lot9_sons_enfance.php,
 * archives_ukus.php, vols_trains.php).
 */

const MESCLES_TABLE = 'mes_cles';
const MESCLES_TILE_MAX = 3 * 1024 * 1024;
const MESCLES_TILE_TTL = 7 * 86400;
const MESCLES_CACHE_CAP = 300 * 1024 * 1024;

/**
 * 📋 Le registre des « services à clé » : ajouter un service = une ligne ici (et la même dans SERVICES de heritage-mes-cles.js
 * pour les textes de l'écran). how : 'header' (en-tête, avec prefix) ou 'query' (paramètre de l'adresse) ; hosts : les seuls
 * sites vers lesquels la clé peut partir ; re : la forme d'une clé acceptée.
 */
const MESCLES_SERVICES = [
    'discogs' => ['name' => 'Discogs', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Discogs token=', 'hosts' => ['api.discogs.com'], 're' => '/^[A-Za-z0-9]{10,80}$/'],
    'tmdb' => ['name' => 'TMDb', 'how' => 'query', 'param' => 'api_key', 'hosts' => ['api.themoviedb.org'], 're' => '/^[A-Za-z0-9]{32}$/'],
    'europeana' => ['name' => 'Europeana', 'how' => 'query', 'param' => 'wskey', 'hosts' => ['api.europeana.eu'], 're' => '/^[A-Za-z0-9_-]{4,80}$/'],
    'xenocanto' => ['name' => 'xeno-canto', 'how' => 'query', 'param' => 'key', 'hosts' => ['xeno-canto.org'], 're' => '/^[A-Za-z0-9_-]{4,80}$/'],
    'nara' => ['name' => 'NARA', 'how' => 'header', 'header' => 'x-api-key', 'prefix' => '', 'hosts' => ['catalog.archives.gov'], 're' => '/^[A-Za-z0-9._-]{16,200}$/'],
    'adsblol' => ['name' => 'adsb.lol', 'how' => 'header', 'header' => '', 'prefix' => '', 'hosts' => ['api.adsb.lol'], 're' => '/^[A-Za-z0-9._~+\/=-]{8,200}$/', 'free_header' => true],
    // 🔑 Services avec ma clé (lib/services_cle.php ; registre complet : svk_registry() dans lib/services_cle_cles.php) ; hosts [] : l'hôte est celui que le propriétaire a saisi (WebDAV, CalDAV…), vérifié là-bas (anti-SSRF)
    'geonames' => ['name' => 'GeoNames', 'how' => 'query', 'param' => 'username', 'hosts' => ['secure.geonames.org'], 're' => '/^[A-Za-z0-9_.-]{2,80}$/'],
    'mapillary' => ['name' => 'Mapillary', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'OAuth ', 'hosts' => ['graph.mapillary.com'], 're' => '/^[A-Za-z0-9|_.-]{10,300}$/'],
    'escriptorium' => ['name' => 'eScriptorium', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Token ', 'hosts' => [], 're' => '/^[A-Za-z0-9]{10,200}$/'],
    'libretranslate' => ['name' => 'LibreTranslate', 'how' => 'body', 'param' => 'api_key', 'hosts' => ['libretranslate.com'], 're' => '/^[A-Za-z0-9-]{8,200}$/'],
    'zotero' => ['name' => 'Zotero', 'how' => 'header', 'header' => 'Zotero-API-Key', 'prefix' => '', 'hosts' => ['api.zotero.org'], 're' => '/^[A-Za-z0-9]{10,80}$/'],
    'zotero_write' => ['name' => 'Zotero (écriture)', 'how' => 'header', 'header' => 'Zotero-API-Key', 'prefix' => '', 'hosts' => ['api.zotero.org'], 're' => '/^[A-Za-z0-9]{10,80}$/'], // 📤 Atelier de recherche : « Renvoyer vers Zotero » (lib/atelier_plus.php), une clé à part qui permet d’écrire
    'webdav' => ['name' => 'WebDAV', 'how' => 'basic', 'hosts' => [], 're' => '/^[\x20-\x7e]{1,300}$/'],
    's3' => ['name' => 'S3', 'how' => 'sigv4', 'hosts' => [], 're' => '/^[\x21-\x7e]{8,200}$/'],
    'ntfy' => ['name' => 'ntfy', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Bearer ', 'hosts' => ['ntfy.sh'], 're' => '/^[A-Za-z0-9_-]{8,200}$/'],
    'caldav' => ['name' => 'CalDAV', 'how' => 'basic', 'hosts' => [], 're' => '/^[\x20-\x7e]{1,300}$/'],
    'smtp' => ['name' => 'SMTP', 'how' => 'smtp', 'hosts' => [], 're' => '/^[\x20-\x7e]{1,300}$/'],
    'copie-chiffree' => ['name' => 'Clé de secours de la copie en ligne', 'how' => 'local', 'hosts' => [], 're' => '/^[\x21-\x7e]{12,200}$/'],
    // 🤖 IA en ligne avec ta propre clé (lib/ia_en_ligne.php, qui lit par mes_cles_get('ia-claude')…) ; compatible : hôte saisi, vérifié là-bas (anti-SSRF)
    'ia-claude' => ['name' => 'Claude (Anthropic)', 'how' => 'header', 'header' => 'x-api-key', 'prefix' => '', 'hosts' => ['api.anthropic.com'], 're' => '/^[A-Za-z0-9_-]{20,300}$/'],
    'ia-chatgpt' => ['name' => 'ChatGPT (OpenAI)', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Bearer ', 'hosts' => ['api.openai.com'], 're' => '/^[A-Za-z0-9_-]{20,300}$/'],
    'ia-mistral' => ['name' => 'Mistral AI', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Bearer ', 'hosts' => ['api.mistral.ai'], 're' => '/^[A-Za-z0-9_-]{16,300}$/'],
    'ia-compatible' => ['name' => 'Serveur d’IA compatible', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Bearer ', 'hosts' => [], 're' => '/^[\x21-\x7e]{4,400}$/'],
    // 🔑 Services avec ma clé, série 2 (lib/services_cle2*.php, qui lit par sc2_get_key() → mes_cles_get('<id>')) ; hosts [] : ton serveur, adresse saisie là-bas (anti-SSRF)
    'paperless' => ['name' => 'Paperless-ngx', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Token ', 'hosts' => [], 're' => '/^[A-Za-z0-9]{10,200}$/'],
    'immich' => ['name' => 'Immich', 'how' => 'header', 'header' => 'x-api-key', 'prefix' => '', 'hosts' => [], 're' => '/^[A-Za-z0-9_-]{10,200}$/'],
    'transcription' => ['name' => 'Transcription sur mon serveur', 'how' => 'header', 'header' => 'Authorization', 'prefix' => 'Bearer ', 'hosts' => [], 're' => '/^[\x21-\x7e]{4,300}$/'],
    'ors' => ['name' => 'OpenRouteService (ton serveur)', 'how' => 'header', 'header' => 'Authorization', 'prefix' => '', 'hosts' => [], 're' => '/^[\x21-\x7e]{4,300}$/'],
    'languagetool' => ['name' => 'LanguageTool', 'how' => 'body', 'param' => 'apiKey', 'hosts' => ['api.languagetoolplus.com'], 're' => '/^[^\s:@]{1,64}@[^\s:@]{1,190}\.[^\s:@]{2,20}:[A-Za-z0-9_-]{4,200}$/'], // « courriel:clé » (service payant) ; ton serveur : sans clé
    'dpla' => ['name' => 'DPLA', 'how' => 'query', 'param' => 'api_key', 'hosts' => ['api.dp.la'], 're' => '/^[A-Za-z0-9]{20,64}$/'],
    'smithsonian' => ['name' => 'Smithsonian Open Access', 'how' => 'query', 'param' => 'api_key', 'hosts' => ['api.si.edu'], 're' => '/^[A-Za-z0-9]{20,64}$/'],
    'openverse' => ['name' => 'Openverse', 'how' => 'oauth', 'hosts' => ['api.openverse.org'], 're' => '/^[A-Za-z0-9_-]{4,200}:[\x21-\x7e]{4,300}$/'], // « client_id:client_secret » (facultatif)
    'bhl' => ['name' => 'Biodiversity Heritage Library', 'how' => 'query', 'param' => 'apikey', 'hosts' => ['www.biodiversitylibrary.org'], 're' => '/^[A-Za-z0-9-]{8,80}$/'],
    // 📤 Mon site web → Publier (lib/website_publish.php) : le mot de passe WebDAV et la clé privée SFTP (jamais dans site-publish.json)
    'site-webdav' => ['name' => 'Site web : WebDAV', 'how' => 'basic', 'hosts' => [], 're' => '/^[\x20-\x7e]{1,300}$/'],
    'site-sftp' => ['name' => 'Site web : clé SFTP', 'how' => 'local', 'hosts' => [], 're' => '/^-----BEGIN (OPENSSH|RSA|EC|DSA)? ?PRIVATE KEY-----\n[A-Za-z0-9+\/=\n:, -]{40,8000}\n-----END (OPENSSH|RSA|EC|DSA)? ?PRIVATE KEY-----$/'],
    'fond' => ['name' => 'Fond de carte', 'how' => 'template', 'hosts' => [], 're' => '/^[\x21-\x7e]{4,400}$/', 'many' => true],
];

function mes_cles_ro(): bool
{
    if (function_exists('lan_device') && lan_device()) { return true; }
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

function mes_cles_ensure(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE IF NOT EXISTS mes_cles (id TEXT PRIMARY KEY, service TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', url_tpl TEXT NOT NULL DEFAULT '',
        host TEXT NOT NULL DEFAULT '', attribution TEXT NOT NULL DEFAULT '', header_name TEXT NOT NULL DEFAULT '', secret TEXT NOT NULL DEFAULT '', hint TEXT NOT NULL DEFAULT '',
        rights INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, deleted_at TEXT)");
}

/* ═════════ la clé locale (hors base) et le chiffrement ═════════ */

function mes_cles_keyfile(): string { return rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : sys_get_temp_dir()), '/') . '/.mes-cles.key'; }

/** la clé locale : 'k' = trousseau du système (app de bureau), 'f' = fichier local ; null = absente (et pas créée) */
function mes_cles_master(string $kind, bool $create = false): ?string
{
    if ($kind === 'k') {
        $b = base64_decode((string) getenv('LCNDA_KEYRING_KEY'), true);
        return is_string($b) && strlen($b) === SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES ? $b : null;
    }
    $f = mes_cles_keyfile();
    if (is_file($f)) {
        $b = base64_decode(trim((string) @file_get_contents($f)), true);
        if (is_string($b) && strlen($b) === SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES) { return $b; }
    }
    if (!$create) { return null; }
    if (!is_dir(dirname($f))) { @mkdir(dirname($f), 0700, true); }
    $old = umask(0077);
    // deux enregistrements en même temps (deux fenêtres) : une seule clé, sinon ce que l'autre vient de chiffrer avec la sienne serait illisible pour toujours
    $lock = @fopen($f . '.lock', 'c');
    if ($lock) { flock($lock, LOCK_EX); clearstatcache(true, $f); }
    if (is_file($f) && ($k = mes_cles_master($kind)) !== null) { umask($old); if ($lock) { fclose($lock); } return $k; }
    if (is_file($f)) { // vide ou abîmée (coupure de courant) : ce qu'elle protégeait ne se lit plus ; gardée à côté, sinon plus rien ne s'enregistrerait
        $raw = @file_get_contents($f);
        if ($raw === false || !@rename($f, $f . '.abimee-' . date('Ymd-His'))) { umask($old); if ($lock) { fclose($lock); } throw new RuntimeException(i18n_t($raw === false ? 'Lecture impossible.' : 'Écriture impossible dans le dossier des données.')); }
    }
    $k = sodium_crypto_aead_xchacha20poly1305_ietf_keygen();
    $ok = @file_put_contents($f . '.tmp', base64_encode($k)) !== false && @rename($f . '.tmp', $f);
    umask($old);
    if ($lock) { fclose($lock); }
    if (!$ok) { throw new RuntimeException(i18n_t('Écriture impossible dans le dossier des données.')); }
    @chmod($f, 0600);
    return $k;
}
function mes_cles_protection(): string { return mes_cles_master('k') !== null ? 'keychain' : 'file'; }

function mes_cles_seal(string $id, string $plain): string
{
    $kind = mes_cles_master('k') !== null ? 'k' : 'f';
    $master = mes_cles_master($kind, true);
    $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
    $c = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt($plain, 'lcnda-mes-cles:' . $id, $nonce, $master);
    sodium_memzero($master);
    return $kind . '1:' . base64_encode($nonce . $c);
}
function mes_cles_open(string $id, string $sealed): ?string
{
    if (!preg_match('/^([kf])1:([A-Za-z0-9+\/=]+)$/', $sealed, $m)) { return null; }
    $master = mes_cles_master($m[1]);
    if ($master === null) { return null; }
    $raw = base64_decode($m[2], true);
    $n = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
    if (!is_string($raw) || strlen($raw) <= $n) { return null; }
    $p = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(substr($raw, $n), 'lcnda-mes-cles:' . $id, substr($raw, 0, $n), $master);
    sodium_memzero($master);
    return is_string($p) ? $p : null;
}

/**
 * 🔒 Les éléments chiffrés avec la clé de l'ordinateur (carnets confidentiels et coins secrets : lib/carnets_vie.php ; « Préparer l'après » et valeurs des
 * objets : lib/grandes_idees_a.php). Une sauvegarde les contient, mais jamais leur clé : ailleurs, ils ne se relisent pas, et l'app le dit.
 * → ['sealed' => combien il y en a, 'unreadable' => combien ne se lisent pas sur cet ordinateur]
 */
function mes_cles_sealed_counts(PDO $pdo): array
{
    $out = ['sealed' => 0, 'unreadable' => 0];
    foreach ([
        'cv_items' => ["SELECT 'carnets-vie:' || carnet AS ad, sealed AS s FROM cv_items WHERE deleted=0 AND sealed<>''", "SELECT 'carnets-vie:spot:' || carnet AS ad, spot AS s FROM cv_items WHERE deleted=0 AND spot<>''"],
        // les pièces jointes : comptées une par une, lues d'après leur page (même clé ; ouvrir chaque photo serait long)
        'cv_files' => ["SELECT 'carnets-vie:' || f.carnet AS ad, i.sealed AS s FROM cv_files f JOIN cv_items i ON i.id=f.item_id WHERE f.deleted=0 AND i.deleted=0 AND i.sealed<>''"],
        'gia_items' => ["SELECT 'gia:' || kind AS ad, sealed AS s FROM gia_items WHERE deleted=0 AND sealed<>''"],
        'gia_pages' => ["SELECT 'gia:page:' || kind AS ad, sealed AS s FROM gia_pages WHERE sealed<>'' AND kind NOT LIKE 'garde:%'"],
        'gia_values' => ["SELECT 'gia:value' AS ad, sealed AS s FROM gia_values WHERE sealed<>''"],
    ] as $table => $queries) {
        if (!db_table_exists($pdo, $table)) { continue; }
        foreach ($queries as $sql) {
            $st = $pdo->query($sql);
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $out['sealed']++;
                if (mes_cles_open((string) $r['ad'], (string) $r['s']) === null) { $out['unreadable']++; }
            }
            $st->closeCursor();
        }
    }
    return $out;
}

function mes_cles_hint(string $k): string { return '•••• ' . (strlen($k) > 8 ? substr($k, -4) : ''); }

/* ═════════ lire une clé (pour les autres fichiers PHP) ═════════ */

/** la clé d'un service (ou d'un fond : son id), '' sinon — jamais pour un appareil invité ni en consultation */
function mes_cles_get(string $serviceOrId, ?PDO $pdo = null): string
{
    if (mes_cles_ro()) { return ''; }
    try {
        $pdo = $pdo ?? db();
        if (!db_table_exists($pdo, MESCLES_TABLE)) { return ''; }
        $id = str_starts_with($serviceOrId, 'f_') ? $serviceOrId : 's_' . $serviceOrId;
        $st = $pdo->prepare('SELECT id, secret FROM mes_cles WHERE id=? AND deleted_at IS NULL');
        $st->execute([$id]); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
        if (!$r) { return ''; }
        return (string) (mes_cles_open((string) $r['id'], (string) $r['secret']) ?? '');
    } catch (Throwable) { return ''; }
}

/** les en-têtes HTTP à ajouter pour un service qui passe la clé par en-tête ([] sinon) */
function mes_cles_headers(string $service, ?PDO $pdo = null): array
{
    $s = MESCLES_SERVICES[$service] ?? null;
    if (!$s || $s['how'] !== 'header') { return []; }
    $k = mes_cles_get($service, $pdo);
    if ($k === '') { return []; }
    $name = (string) ($s['header'] ?? '');
    if (!empty($s['free_header'])) {
        try { $pdo = $pdo ?? db(); $st = $pdo->prepare('SELECT header_name FROM mes_cles WHERE id=? AND deleted_at IS NULL'); $st->execute(['s_' . $service]); $name = (string) ($st->fetchColumn() ?: ''); $st->closeCursor(); } catch (Throwable) { $name = ''; }
    }
    if (!preg_match('/^[A-Za-z][A-Za-z0-9-]{1,40}$/', $name)) { return []; }
    return [$name . ': ' . ($s['prefix'] ?? '') . $k];
}

/* ═════════ les adresses : forme, hôte, anti-SSRF ═════════ */

/** une adresse de tuiles avec {cle} (ou une clé passée par en-tête) : '' si elle va, sinon la raison */
function mes_cles_check_tpl(string $u, bool $headerKey = false): string
{
    $u = trim($u);
    if (strlen($u) > 600 || preg_match('/[\s"<>\\\\]/', $u)) { return i18n_t('Adresse illisible.'); }
    if (!preg_match('~^https?://([A-Za-z0-9.-]+)(:\d{2,5})?/~', $u, $m)) { return i18n_t('L’adresse doit commencer par https:// (ou http://) et viser un site.'); }
    $host = strtolower($m[1]);
    if (!str_contains($host, '.') || filter_var($host, FILTER_VALIDATE_IP) || preg_match('/(^|\.)(localhost|local|internal|lan|home|intranet)$/', $host) || preg_match('/^[0-9.]+$/', $host)) {
        return i18n_t('Cette adresse ne vise pas un site public.');
    }
    if (!preg_match('/\{z\}/', $u) || !preg_match('/\{x\}/', $u) || !preg_match('/\{-?y\}/', $u)) { return i18n_t('Il manque {z}, {x} ou {y} dans l’adresse.'); }
    if (preg_match('/[{](?!z\}|x\}|-?y\}|s\}|cle\})/', $u)) { return i18n_t('Seuls {z}, {x}, {y}, {-y}, {s} et {cle} sont compris.'); }
    if (!$headerKey && !str_contains($u, '{cle}')) { return i18n_t('Mets {cle} dans l’adresse, à la place de ta clé.'); }
    return '';
}
function mes_cles_host_of(string $url): string { return strtolower((string) parse_url($url, PHP_URL_HOST)); }

/** une adresse IP publique ? (refuse privé, réservé, lien local, boucle) */
function mes_cles_ip_public(string $ip): bool
{
    if (getenv('GENEALOGY_TEST') === '1' && getenv('LCNDA_MESCLES_TEST_LOOPBACK') === '1' && ($ip === '127.0.0.1' || $ip === '::1')) { return true; } // essais seulement (faux site local)
    return (bool) filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)
        && !preg_match('/^(0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|169\.254\.|fe80:|fc|fd|::ffff:)/i', $ip);
}
/** les adresses IP d'un hôte, toutes publiques, sinon [] ($known : le nom a-t-il été trouvé ? non = pas de connexion, ou nom qui n'existe pas) */
function mes_cles_resolve(string $host, ?bool &$known = null): array
{
    $known = true;
    if (getenv('GENEALOGY_TEST') === '1' && getenv('LCNDA_MESCLES_TEST_LOOPBACK') === '1' && preg_match('/\.test$/', $host)) { return ['127.0.0.1']; } // essais : *.test → le faux site local
    $ips = [];
    foreach (@dns_get_record($host, DNS_A | DNS_AAAA) ?: [] as $r) { if (!empty($r['ip'])) { $ips[] = $r['ip']; } if (!empty($r['ipv6'])) { $ips[] = $r['ipv6']; } }
    if (!$ips) { $ips = @gethostbynamel($host) ?: []; }
    $known = $ips !== [];
    foreach ($ips as $ip) { if (!mes_cles_ip_public($ip)) { return []; } }
    return $ips;
}

/**
 * Une demande sûre (relais) : seulement l'hôte permis, IP publique imposée à curl (pas de seconde résolution), pas de
 * redirection, délai et taille bornés. Le secret n'apparaît dans aucun message. → {code, body, type}
 */
function mes_cles_http(string $url, array $allowHosts, array $headers = [], array $o = []): array
{
    $secret = (string) ($o['secret'] ?? '');
    $clean = static fn(string $s) => $secret !== '' ? str_replace([$secret, rawurlencode($secret)], '•••', $s) : $s;
    $p = parse_url($url);
    $scheme = strtolower((string) ($p['scheme'] ?? '')); $host = strtolower((string) ($p['host'] ?? ''));
    if (!in_array($scheme, ['http', 'https'], true) || $host === '') { throw new RuntimeException(i18n_t('Adresse refusée.')); }
    if (!in_array($host, array_map('strtolower', $allowHosts), true)) { throw new RuntimeException(i18n_t('Adresse refusée : ce n’est pas le site enregistré.')); }
    if (filter_var($host, FILTER_VALIDATE_IP) || !str_contains($host, '.')) { throw new RuntimeException(i18n_t('Adresse refusée.')); }
    $port = (int) ($p['port'] ?? ($scheme === 'https' ? 443 : 80));
    $ips = mes_cles_resolve($host, $known);
    if (!$ips) { throw new RuntimeException($known ? i18n_t('Adresse refusée : ce site n’est pas sur Internet public.') : i18n_t('Serveur introuvable : vérifie l’adresse (ou la connexion à Internet).')); }
    $max = (int) ($o['max'] ?? MESCLES_TILE_MAX); $body = ''; $over = false; $got = 0;
    $fh = isset($o['to']) ? @fopen((string) $o['to'], 'wb') : null; // un gros fichier (horaires) : écrit au fil de l'eau
    if (isset($o['to']) && !$fh) { throw new RuntimeException(i18n_t('Écriture impossible dans le dossier des données.')); }
    $ch = curl_init($url);
    $ip = $ips[0]; $pin = str_contains($ip, ':') ? '[' . $ip . ']' : $ip;
    curl_setopt_array($ch, [
        CURLOPT_RESOLVE => [$host . ':' . $port . ':' . $pin], CURLOPT_FOLLOWLOCATION => false, CURLOPT_MAXREDIRS => 0,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_CONNECTTIMEOUT => (int) ($o['connect'] ?? 4), CURLOPT_TIMEOUT => (int) ($o['timeout'] ?? 8),
        CURLOPT_HTTPHEADER => array_merge(['User-Agent: LCNDA-genealogie/1.0 (logiciel de genealogie installe chez soi)'], $headers),
        CURLOPT_RETURNTRANSFER => false, CURLOPT_HEADER => false, CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$body, &$over, &$got, $max, $fh) { $got += strlen($chunk); if ($got > $max) { $over = true; return 0; } if ($fh) { return (int) fwrite($fh, $chunk); } $body .= $chunk; return strlen($chunk); },
    ] + lcnda_curl_tls());
    if (defined('CURLOPT_PROXY')) { curl_setopt($ch, CURLOPT_PROXY, ''); } // jamais par un relais du système : l'IP vérifiée est celle qu'on joint
    $ok = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $type = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE); $err = curl_error($ch);
    curl_close($ch);
    if ($fh) { fclose($fh); if ($over || $ok === false) { @unlink((string) $o['to']); } } // un gros fichier à moitié reçu ne reste pas sur le disque
    if ($over) { throw new RuntimeException(i18n_t('Réponse trop grosse.')); }
    if ($ok === false) { throw new RuntimeException($clean(i18n_t('Le site ne répond pas : {e}', ['e' => $err]))); }
    return ['code' => $code, 'body' => $body, 'type' => $type];
}

/** l'adresse d'une tuile, clé comprise (jamais renvoyée au navigateur) */
function mes_cles_tile_url(string $tpl, int $z, int $x, int $y, string $key, bool $headerKey): string
{
    $sub = ['a', 'b', 'c'][($x + $y) % 3];
    return strtr($tpl, ['{z}' => (string) $z, '{x}' => (string) $x, '{y}' => (string) $y, '{-y}' => (string) ((2 ** $z) - 1 - $y), '{s}' => $sub, '{cle}' => $headerKey ? '' : rawurlencode($key)]);
}

/* ═════════ GET : la liste (sans aucune clé) ═════════ */

function mes_cles_list(PDO $pdo): array
{
    $out = ['ro' => mes_cles_ro(), 'protection' => mes_cles_protection(), 'items' => [], 'services' => array_map(static fn($s) => ['name' => $s['name'], 'how' => $s['how'], 'hosts' => $s['hosts'], 'many' => !empty($s['many']), 'free_header' => !empty($s['free_header'])], MESCLES_SERVICES)];
    if ($out['ro'] || !db_table_exists($pdo, MESCLES_TABLE)) { return $out; }
    $rows = $pdo->query('SELECT id, service, label, url_tpl, host, attribution, header_name, secret, hint, rights, updated_at FROM mes_cles WHERE deleted_at IS NULL ORDER BY created_at, id')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as $r) {
        $out['items'][] = ['id' => (string) $r['id'], 'service' => (string) $r['service'], 'label' => (string) $r['label'], 'url_tpl' => (string) $r['url_tpl'], 'host' => (string) $r['host'],
            'attribution' => (string) $r['attribution'], 'header_name' => (string) $r['header_name'], 'hint' => (string) $r['hint'], 'rights' => (int) $r['rights'] === 1,
            'readable' => mes_cles_open((string) $r['id'], (string) $r['secret']) !== null, 'v' => substr(sha1((string) $r['updated_at'] . $r['id']), 0, 8)];
    }
    return $out;
}

/* ═════════ GET : le relais des tuiles ═════════ */

function mes_cles_tile_fail(int $code, string $msg): never
{
    http_response_code($code);
    header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
    echo $msg; exit;
}
function mes_cles_cache_dir(string $id): string
{
    return rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : sys_get_temp_dir()), '/') . '/cache/mes-cles-tuiles/' . preg_replace('/[^a-z0-9_]/', '', $id);
}
function mes_cles_tile(PDO $pdo, array $q): never
{
    if (mes_cles_ro()) { mes_cles_tile_fail(403, 'Refusé.'); }
    // seulement une image de la page : une carte exportée (fetch, crossOrigin) n'a pas ces tuiles, elle prend le fond libre
    $dest = (string) ($_SERVER['HTTP_SEC_FETCH_DEST'] ?? ''); $mode = (string) ($_SERVER['HTTP_SEC_FETCH_MODE'] ?? ''); $site = (string) ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '');
    if ($dest !== 'image' || $mode !== 'no-cors' || $site !== 'same-origin') { mes_cles_tile_fail(403, 'Seulement pour l’affichage dans l’app.'); }
    $id = (string) ($q['id'] ?? ''); $z = safe_int($q['z'] ?? -1, -1); $x = safe_int($q['x'] ?? -1, -1); $y = safe_int($q['y'] ?? -1, -1);
    if (!preg_match('/^f_[a-z0-9]{6,24}$/', $id) || $z < 0 || $z > 22 || $x < 0 || $y < 0 || $x >= 2 ** $z || $y >= 2 ** $z) { mes_cles_tile_fail(404, 'Tuile inconnue.'); }
    if (!db_table_exists($pdo, MESCLES_TABLE)) { mes_cles_tile_fail(404, 'Tuile inconnue.'); }
    $st = $pdo->prepare("SELECT id, url_tpl, host, header_name, secret, updated_at FROM mes_cles WHERE id=? AND service='fond' AND deleted_at IS NULL");
    $st->execute([$id]); $r = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if (!$r) { mes_cles_tile_fail(404, 'Tuile inconnue.'); }
    $dir = mes_cles_cache_dir($id); $f = $dir . '/' . sha1($r['updated_at'] . "|$z|$x|$y") . '.tile';
    if (is_file($f) && filemtime($f) > time() - MESCLES_TILE_TTL) { mes_cles_send_tile((string) file_get_contents($f)); }
    $key = mes_cles_open((string) $r['id'], (string) $r['secret']);
    if ($key === null) { mes_cles_tile_fail(409, 'Clé illisible ici : retape-la dans 🔑 Mes clés.'); }
    $hdrKey = (string) $r['header_name'] !== '';
    try {
        $res = mes_cles_http(mes_cles_tile_url((string) $r['url_tpl'], $z, $x, $y, $key, $hdrKey), [(string) $r['host']], $hdrKey ? [$r['header_name'] . ': ' . $key] : [], ['secret' => $key]);
    } catch (Throwable $e) { mes_cles_tile_fail(502, $e->getMessage()); }
    if ($res['code'] !== 200 || !mes_cles_is_image($res['body'])) { mes_cles_tile_fail(502, 'Le fournisseur n’a pas donné d’image (' . $res['code'] . ').'); }
    if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    @file_put_contents($f, $res['body'], LOCK_EX);
    if (random_int(1, 60) === 1) { mes_cles_cache_prune(); }
    mes_cles_send_tile($res['body']);
}
function mes_cles_is_image(string $b): bool
{
    return str_starts_with($b, "\x89PNG") || str_starts_with($b, "\xFF\xD8\xFF") || (str_starts_with($b, 'RIFF') && substr($b, 8, 4) === 'WEBP') || str_starts_with($b, 'GIF8');
}
function mes_cles_send_tile(string $b): never
{
    $type = str_starts_with($b, "\x89PNG") ? 'image/png' : (str_starts_with($b, "\xFF\xD8") ? 'image/jpeg' : (str_starts_with($b, 'GIF8') ? 'image/gif' : 'image/webp'));
    header('Content-Type: ' . $type); header('Cache-Control: private, max-age=3600'); header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'"); header('Cross-Origin-Resource-Policy: same-origin');
    echo $b; exit;
}
/** le cache des tuiles ne dépasse pas MESCLES_CACHE_CAP : les plus anciennes partent */
function mes_cles_cache_prune(): void
{
    $root = dirname(mes_cles_cache_dir('x'));
    $files = [];
    foreach (glob($root . '/*/*.tile') ?: [] as $f) { $files[$f] = [(int) @filemtime($f), (int) @filesize($f)]; }
    $total = array_sum(array_column($files, 1));
    if ($total <= MESCLES_CACHE_CAP) { return; }
    uasort($files, static fn($a, $b) => $a[0] <=> $b[0]);
    foreach ($files as $f => [$t, $s]) { if ($total <= MESCLES_CACHE_CAP * 0.8) { break; } @unlink($f); $total -= $s; }
}
function mes_cles_cache_forget(string $id): void { foreach (glob(mes_cles_cache_dir($id) . '/*.tile') ?: [] as $f) { @unlink($f); } @rmdir(mes_cles_cache_dir($id)); }

/* ═════════ POST ═════════ */

function mes_cles_new_id(): string { return 'f_' . substr(bin2hex(random_bytes(8)), 0, 12); }

function mes_cles_write(PDO $pdo, array $d): array
{
    if (mes_cles_ro()) { throw new RuntimeException(i18n_t('Mode consultation : rien ne peut être modifié.')); }
    $op = (string) ($d['op'] ?? '');
    mes_cles_ensure($pdo);
    mes_cles_purge_settings($pdo);
    // une clé oubliée : sa ligne chiffrée reste une heure (↶ Annuler), puis elle est effacée pour de bon
    $pdo->exec("DELETE FROM mes_cles WHERE deleted_at IS NOT NULL AND deleted_at < datetime('now', '-1 hour')");
    switch ($op) {
        case 'save': return mes_cles_save($pdo, $d);
        case 'forget':
            $id = (string) ($d['id'] ?? '');
            $st = $pdo->prepare('UPDATE mes_cles SET deleted_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL');
            $st->execute([$id]);
            if ($st->rowCount() < 1) { throw new LcndaBadInput(i18n_t('Clé introuvable.')); }
            if (str_starts_with($id, 'f_')) { mes_cles_cache_forget($id); }
            return ['ok' => true, 'id' => $id];
        case 'restore':
            $id = (string) ($d['id'] ?? '');
            $st = $pdo->prepare('UPDATE mes_cles SET deleted_at=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NOT NULL');
            $st->execute([$id]);
            return ['ok' => true, 'restored' => $st->rowCount() > 0];
        case 'migrate': return mes_cles_migrate($pdo, $d);
        case 'try': return mes_cles_try($d, $pdo);
        default: throw new LcndaBadInput(i18n_t('Demande inconnue.'));
    }
}

/** enregistre (ajoute ou change) une clé de service ou un fond avec clé ; la clé peut rester vide pour garder l'ancienne */
function mes_cles_save(PDO $pdo, array $d): array
{
    $service = (string) ($d['service'] ?? '');
    $s = MESCLES_SERVICES[$service] ?? null;
    if (!$s) { throw new LcndaBadInput(i18n_t('Service inconnu.')); }
    $key = trim((string) ($d['key'] ?? ''));
    if ($key !== '' && !preg_match($s['re'], $key)) { throw new LcndaBadInput(i18n_t('Cette clé n’a pas la forme attendue pour {s}.', ['s' => $s['name']])); }
    $label = mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string) ($d['label'] ?? ''))), 0, 80);
    $attr = mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f]+/u', ' ', (string) ($d['attribution'] ?? ''))), 0, 300);
    $hdr = trim((string) ($d['header_name'] ?? ''));
    if ($hdr !== '' && !preg_match('/^[A-Za-z][A-Za-z0-9-]{1,40}$/', $hdr)) { throw new LcndaBadInput(i18n_t('Nom d’en-tête illisible.')); }
    $tpl = ''; $host = '';
    if ($service === 'fond') {
        $tpl = trim((string) ($d['url_tpl'] ?? ''));
        $why = mes_cles_check_tpl($tpl, $hdr !== '');
        if ($why !== '') { throw new LcndaBadInput($why); }
        if ($attr === '') { throw new LcndaBadInput(i18n_t('L’attribution demandée par le fournisseur est obligatoire.')); }
        if (empty($d['rights'])) { throw new LcndaBadInput(i18n_t('Coche « J’ai le droit d’utiliser ce fond selon les conditions du fournisseur ».')); }
        $host = mes_cles_host_of($tpl);
        if ($key !== '' && str_contains($tpl, $key)) { throw new LcndaBadInput(i18n_t('La clé est écrite dans l’adresse : mets {cle} à sa place.')); }
        if ($label === '') { $label = i18n_t('Mon fond avec clé'); }
        $id = (string) ($d['id'] ?? '');
        if ($id !== '' && !preg_match('/^f_[a-z0-9]{6,24}$/', $id)) { throw new LcndaBadInput(i18n_t('Clé introuvable.')); }
        if ($id === '') { $id = mes_cles_new_id(); }
    } else {
        $id = 's_' . $service;
        $host = $s['hosts'][0] ?? '';
        if (!empty($s['free_header']) && $hdr === '') { throw new LcndaBadInput(i18n_t('Indique le nom de l’en-tête où va la clé (voir la page du fournisseur).')); }
        if (empty($s['free_header'])) { $hdr = ''; }
        $label = $s['name'];
    }
    $st = $pdo->prepare('SELECT secret, hint, host, deleted_at FROM mes_cles WHERE id=?'); $st->execute([$id]); $old = $st->fetch(PDO::FETCH_ASSOC); $st->closeCursor();
    if ($key === '' && (!$old || $old['deleted_at'] !== null || ($service === 'fond' && (string) $old['host'] !== $host))) { throw new LcndaBadInput(i18n_t('Tape la clé.')); }
    $secret = $key !== '' ? mes_cles_seal($id, $key) : (string) $old['secret'];
    $hint = $key !== '' ? mes_cles_hint($key) : (string) $old['hint'];
    $pdo->prepare('INSERT INTO mes_cles(id, service, label, url_tpl, host, attribution, header_name, secret, hint, rights, updated_at, deleted_at) VALUES(?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP,NULL)
        ON CONFLICT(id) DO UPDATE SET label=excluded.label, url_tpl=excluded.url_tpl, host=excluded.host, attribution=excluded.attribution, header_name=excluded.header_name,
        secret=excluded.secret, hint=excluded.hint, rights=excluded.rights, updated_at=CURRENT_TIMESTAMP, deleted_at=NULL')
        ->execute([$id, $service, $label, $tpl, $host, $attr, $hdr, $secret, $hint, $service === 'fond' ? 1 : 0]);
    if (str_starts_with($id, 'f_')) { mes_cles_cache_forget($id); }
    if ($service === 'nara') { $legacy = rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : sys_get_temp_dir()), '/') . '/genealogie-nara-cle.json'; if (is_file($legacy)) { @unlink($legacy); } }
    return ['ok' => true, 'id' => $id, 'hint' => $hint, 'created' => !$old];
}

/**
 * 🔄 Les anciennes copies en clair : les clés que le navigateur gardait (« genealogie-artist-keys » : Discogs, TMDb ;
 * « genealogie-lot9-cles » : Europeana, xeno-canto) arrivent ici, chiffrées ; une clé déjà enregistrée n'est pas remplacée.
 * La page efface ensuite sa copie. La clé NARA (fichier en clair genealogie-nara-cle.json) suit le même chemin.
 */
function mes_cles_migrate(PDO $pdo, array $d): array
{
    $done = [];
    foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 10) as $it) {
        $service = (string) ($it['service'] ?? ''); $key = trim((string) ($it['key'] ?? ''));
        if (!in_array($service, ['discogs', 'tmdb', 'europeana', 'xenocanto'], true) || $key === '' || !preg_match(MESCLES_SERVICES[$service]['re'], $key)) { continue; }
        if (mes_cles_get($service, $pdo) !== '') { $done[] = $service; continue; }
        mes_cles_save($pdo, ['service' => $service, 'key' => $key]); $done[] = $service;
    }
    $legacy = rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : sys_get_temp_dir()), '/') . '/genealogie-nara-cle.json';
    if (is_file($legacy)) {
        $j = json_decode((string) @file_get_contents($legacy), true); $k = is_array($j) ? trim((string) ($j['key'] ?? '')) : '';
        if ($k !== '' && preg_match(MESCLES_SERVICES['nara']['re'], $k) && mes_cles_get('nara', $pdo) === '') { mes_cles_save($pdo, ['service' => 'nara', 'key' => $k]); $done[] = 'nara'; }
        @unlink($legacy);
    }
    return ['ok' => true, 'migrated' => $done];
}

/** les clés copiées dans les réglages de la base par une ancienne version (avant LOCAL_ONLY) : effacées (idempotent, POST seulement) */
function mes_cles_purge_settings(PDO $pdo): void
{
    try { if (db_table_exists($pdo, 'app_settings')) { $pdo->exec("DELETE FROM app_settings WHERE key IN ('genealogie-artist-keys', 'genealogie-lot9-cles')"); } } catch (Throwable) {}
}

/** 👁 Essayer : une tuile du fond (adresse et clé tapées, rien n'est gardé) → {ok, image: data:…} */
function mes_cles_try(array $d, ?PDO $pdo = null): array
{
    $tpl = trim((string) ($d['url_tpl'] ?? '')); $key = trim((string) ($d['key'] ?? '')); $hdr = trim((string) ($d['header_name'] ?? ''));
    $why = mes_cles_check_tpl($tpl, $hdr !== '');
    if ($why !== '') { return ['ok' => false, 'message' => $why]; }
    if ($hdr !== '' && !preg_match('/^[A-Za-z][A-Za-z0-9-]{1,40}$/', $hdr)) { return ['ok' => false, 'message' => i18n_t('Nom d’en-tête illisible.')]; }
    if ($key === '') { // la clé enregistrée de ce fond, seulement si l'adresse vise toujours le même site
        $pdo ??= db(); mes_cles_ensure($pdo);
        $st = $pdo->prepare("SELECT id FROM mes_cles WHERE id=? AND service='fond' AND host=? AND deleted_at IS NULL"); $st->execute([(string) ($d['id'] ?? ''), mes_cles_host_of($tpl)]);
        $id = (string) $st->fetchColumn(); $st->closeCursor(); if ($id !== '') { $key = mes_cles_get($id, $pdo); }
    }
    if ($key === '' || !preg_match(MESCLES_SERVICES['fond']['re'], $key)) { return ['ok' => false, 'message' => i18n_t('Tape la clé.')]; }
    try { $r = mes_cles_http(mes_cles_tile_url($tpl, 5, 16, 11, $key, $hdr !== ''), [mes_cles_host_of($tpl)], $hdr !== '' ? [$hdr . ': ' . $key] : [], ['secret' => $key]); }
    catch (Throwable $e) { return ['ok' => false, 'message' => $e->getMessage()]; }
    if ($r['code'] !== 200 || !mes_cles_is_image($r['body'])) { return ['ok' => false, 'message' => i18n_t('Aucune tuile : vérifie l’adresse et la clé (le fournisseur a répondu {c}).', ['c' => (string) $r['code']])]; }
    return ['ok' => true, 'image' => 'data:image/' . (str_starts_with($r['body'], "\x89PNG") ? 'png' : 'jpeg') . ';base64,' . base64_encode($r['body'])];
}

function mes_cles_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    if ($action === 'mes_cles_tile' && !$isWrite) { mes_cles_tile($pdo, $_GET); }
    try {
        if ($action === 'mes_cles' && !$isWrite) { json_response(mes_cles_list($pdo)); }
        if ($action === 'mes_cles_write' && $isWrite) { json_response(['ok' => true, 'result' => mes_cles_write($pdo, $payload)]); }
        json_response(['error' => i18n_t('Demande inconnue.')], 400);
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
    catch (Throwable $e) { json_response(['error' => $e->getMessage()], 422); }
}
