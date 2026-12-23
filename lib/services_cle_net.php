<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé — tout ce qui part sur Internet passe ici (côté serveur, jamais depuis la page).
 *
 *  🛡 svk_http() :
 *   - https seulement ; http accepté pour un serveur du réseau de la maison quand le propriétaire a coché « serveur de mon réseau » ;
 *   - hôte du service seulement (liste fixe : GeoNames, Mapillary, Zotero…), ou l'hôte que le propriétaire a saisi (WebDAV, CalDAV,
 *     eScriptorium, ntfy, LibreTranslate) ;
 *   - le nom est résolu et TOUTES ses adresses doivent être publiques (link_ip_public, lib/collections.php) ; une adresse privée
 *     (127.x, 10.x, 192.168.x, fc00::/7…) seulement avec la case « serveur de mon réseau » ; jamais 169.254.x / fe80:: (adresses
 *     des métadonnées d'un nuage), jamais 0.0.0.0 ; l'adresse vérifiée est figée (CURLOPT_RESOLVE, pas de « DNS rebinding ») ;
 *   - jamais par un proxy ; redirections non suivies (sauf images, revérifiées une à une) ; délai et taille bornés ;
 *   - un User-Agent qui dit ce que c'est (SVK_UA), sans rien de personnel ; les mots de passe ne sont jamais dans un message d'erreur.
 *  📄 svk_xml() : XML sans DTD ni entités (refus de <!DOCTYPE / <!ENTITY : XXE, « milliard de rires »), LIBXML_NONET.
 *  Essais (GENEALOGY_TEST=1 seulement) : LCNDA_TEST_SVK_ORIGIN (http://127.0.0.1:port) remplace l'adresse des services fixes.
 */

const SVK_UA = 'LCNDA-ServicesCle/1.0 (application de genealogie sur ordinateur)';

/** l'adresse d'un service fixe (ou celle du faux serveur de l'essai) */
function svk_base(string $real): string
{
    $o = svk_test_origin();
    if ($o === '') { return $real; }
    $p = parse_url($real);
    return $o . '/' . ($p['host'] ?? '') . rtrim((string) ($p['path'] ?? ''), '/');
}
function svk_test_origin(): string
{
    $o = (string) getenv('LCNDA_TEST_SVK_ORIGIN');
    return getenv('GENEALOGY_TEST') === '1' && preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $o) ? $o : '';
}

/** une IP permise ? publique toujours ; privée seulement avec « serveur de mon réseau » ; jamais lien-local ni « non spécifiée » */
function svk_ip_ok(string $ip, bool $privateOk): bool
{
    if (function_exists('link_ip_public') && link_ip_public($ip)) { return true; }
    if (!$privateOk) { return false; }
    $bin = @inet_pton($ip); if ($bin === false) { return false; }
    if (strlen($bin) === 4) {
        if (ord($bin[0]) === 169 && ord($bin[1]) === 254) { return false; }      // 169.254/16 : métadonnées
        if (ord($bin[0]) === 0) { return false; }                                 // 0.0.0.0/8
        return true;
    }
    if (ord($bin[0]) === 0xfe && (ord($bin[1]) & 0xc0) === 0x80) { return false; } // fe80::/10
    if ($bin === str_repeat("\0", 16)) { return false; }                           // ::
    if (str_starts_with($bin, str_repeat("\0", 10) . "\xff\xff")) { return svk_ip_ok((string) inet_ntop(substr($bin, 12)), $privateOk); }
    return true;
}

/**
 * Une adresse saisie par le propriétaire (WebDAV, CalDAV, eScriptorium…) → adresse propre ('' si refusée).
 * https obligatoire, sauf « serveur de mon réseau » (http permis). Jamais d'identifiant dans l'adresse.
 */
function svk_user_url(string $u, bool $privateOk): string
{
    $u = trim($u);
    if ($u === '' || strlen($u) > 1000 || preg_match('/[\s<>"\'\\\\]/', $u)) { return ''; }
    $p = parse_url($u);
    if (!is_array($p) || empty($p['host']) || isset($p['user']) || isset($p['pass']) || isset($p['fragment'])) { return ''; }
    $s = strtolower((string) ($p['scheme'] ?? ''));
    if ($s !== 'https' && !($s === 'http' && $privateOk)) { return ''; }
    return $u;
}

/**
 * Une requête HTTP bornée et vérifiée.
 * $o : method, url, headers (liste), body (texte), file (chemin à envoyer), max (octets reçus), timeout (s), hosts (liste fixe),
 *      private_ok (bool), basic ([user, motdepasse]), follow (bool : images seulement), to_file (chemin).
 * → ['code' => int, 'body' => string, 'headers' => [nom minuscule => valeur], 'type' => string]
 * @throws LcndaBadInput adresse refusée ; RuntimeException réseau
 */
function svk_http(array $o): array
{
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Impossible : PHP n’a pas l’extension curl.')); }
    $method = strtoupper((string) ($o['method'] ?? 'GET'));
    $url = (string) ($o['url'] ?? '');
    $max = max(1024, (int) ($o['max'] ?? 2 * 1024 * 1024));
    $timeout = max(3, min(900, (int) ($o['timeout'] ?? 20)));
    $privateOk = !empty($o['private_ok']);
    $hosts = isset($o['hosts']) && is_array($o['hosts']) ? array_map('strtolower', $o['hosts']) : null;
    for ($hop = 0; $hop < 4; $hop++) {
        $p = parse_url($url);
        $scheme = strtolower((string) ($p['scheme'] ?? '')); $host = strtolower(trim((string) ($p['host'] ?? ''), '[]'));
        $test = svk_test_origin() !== '' && str_starts_with($url, svk_test_origin() . '/');
        $refuse = static fn() => new LcndaBadInput(i18n_t('Adresse refusée : seulement le serveur du service, en https.'));
        if (!$test) {
            if ($host === '' || isset($p['user']) || isset($p['pass'])) { throw $refuse(); }
            if ($scheme !== 'https' && !($scheme === 'http' && $privateOk)) { throw $refuse(); }
            if ($hosts !== null && $hop === 0 && !in_array($host, $hosts, true)) { throw $refuse(); }
        }
        $resolve = [];
        if (!$test) {
            $port = (int) ($p['port'] ?? ($scheme === 'https' ? 443 : 80));
            if (filter_var($host, FILTER_VALIDATE_IP)) {
                if (!svk_ip_ok($host, $privateOk)) { throw new LcndaBadInput(i18n_t('Adresse refusée : ce serveur est sur un réseau privé. Coche « Serveur de mon réseau » si c’est le tien.')); }
            } else {
                if (!$privateOk && ($host === 'localhost' || str_ends_with($host, '.localhost') || str_ends_with($host, '.local') || !str_contains($host, '.'))) { throw new LcndaBadInput(i18n_t('Adresse refusée : ce serveur est sur un réseau privé. Coche « Serveur de mon réseau » si c’est le tien.')); }
                $ips = $host === 'localhost' ? ['127.0.0.1'] : (gethostbynamel($host) ?: []);
                foreach ((@dns_get_record($host, DNS_AAAA) ?: []) as $rec) { if (!empty($rec['ipv6'])) { $ips[] = $rec['ipv6']; } }
                if (!$ips) { throw new RuntimeException(i18n_t('Serveur introuvable : vérifie l’adresse (ou la connexion à Internet).')); }
                foreach ($ips as $ip) { if (!svk_ip_ok($ip, $privateOk)) { throw new LcndaBadInput(i18n_t('Adresse refusée : ce serveur est sur un réseau privé. Coche « Serveur de mon réseau » si c’est le tien.')); } }
                $ip = $ips[0];
                $resolve = [CURLOPT_RESOLVE => [$host . ':' . $port . ':' . (str_contains($ip, ':') ? '[' . $ip . ']' : $ip)]];
            }
        }
        $body = ''; $size = 0; $too = false; $heads = []; $fh = null;
        if (!empty($o['to_file'])) { $fh = fopen((string) $o['to_file'], 'wb'); if (!$fh) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); } }
        $headers = array_values(array_filter(array_map('strval', (array) ($o['headers'] ?? [])), static fn($h) => !preg_match('/[\r\n]/', $h)));
        $ch = curl_init($url);
        $opt = $resolve + [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*',
            CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => $timeout, CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_USERAGENT => SVK_UA,
            CURLOPT_ENCODING => '', CURLOPT_HTTPHEADER => $headers, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HEADERFUNCTION => static function ($c, $line) use (&$heads) { $i = strpos($line, ':'); if ($i !== false) { $heads[strtolower(trim(substr($line, 0, $i)))] = trim(substr($line, $i + 1)); } return strlen($line); },
            CURLOPT_WRITEFUNCTION => static function ($c, $chunk) use (&$body, &$size, &$too, $max, $fh) {
                $size += strlen($chunk); if ($size > $max) { $too = true; return 0; }
                if ($fh) { return fwrite($fh, $chunk) === false ? 0 : strlen($chunk); }
                $body .= $chunk; return strlen($chunk);
            }] + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []);
        if (isset($o['basic']) && is_array($o['basic'])) { $opt[CURLOPT_HTTPAUTH] = CURLAUTH_BASIC; $opt[CURLOPT_USERPWD] = (string) $o['basic'][0] . ':' . (string) $o['basic'][1]; }
        $in = null;
        if (!empty($o['file'])) {
            $in = fopen((string) $o['file'], 'rb'); if (!$in) { throw new RuntimeException(i18n_t('Fichier introuvable.')); }
            $opt[CURLOPT_UPLOAD] = true; $opt[CURLOPT_INFILE] = $in; $opt[CURLOPT_INFILESIZE] = (int) filesize((string) $o['file']);
        } elseif (array_key_exists('body', $o) && $o['body'] !== null) {
            $opt[CURLOPT_POSTFIELDS] = $o['body'];
        }
        curl_setopt_array($ch, $opt);
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $type = strtolower((string) (curl_getinfo($ch, CURLINFO_CONTENT_TYPE) ?: ''));
        $errno = curl_errno($ch); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: '');
        unset($ch); if ($fh) { fclose($fh); } if ($in) { fclose($in); }
        if ($too) { throw new RuntimeException(i18n_t('Réponse trop grosse : arrêtée.')); }
        if ($errno && !$code) { throw new RuntimeException($errno === CURLE_OPERATION_TIMEDOUT ? i18n_t('Le serveur met trop de temps à répondre.') : i18n_t('Le serveur ne répond pas (pas de réseau ?).')); }
        if (!empty($o['follow']) && in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '' && function_exists('link_absolute_url')) { $url = link_absolute_url($url, $loc); $hosts = null; continue; }
        return ['code' => $code, 'body' => $body, 'headers' => $heads, 'type' => $type];
    }
    throw new RuntimeException(i18n_t('Trop de redirections.'));
}

/** un message d'erreur lisible pour un code HTTP (jamais l'adresse complète ni la clé) */
/** une page web (« 200 ») à la place de la réponse attendue : une mauvaise adresse, ou un portail de connexion ; rien n'a été enregistré là-bas */
function svk_web_page(array $r): bool { return $r['code'] === 200 && str_contains($r['type'], 'html'); }

function svk_http_error(int $code): string
{
    return match (true) {
        $code === 401, $code === 403 => i18n_t('Clé refusée par le service (vérifie-la dans « 🔑 Mes clés »).'),
        $code === 404 => i18n_t('Adresse introuvable sur ce serveur.'),
        $code === 429 => i18n_t('Trop de demandes : le service demande d’attendre un peu.'),
        $code >= 500 => i18n_t('Le service a un problème (erreur {code}) : réessaie plus tard.', ['code' => (string) $code]),
        default => i18n_t('Réponse inattendue du service (erreur {code}).', ['code' => (string) $code]),
    };
}

/** JSON reçu → tableau (ou erreur lisible) */
function svk_json(array $r): array
{
    if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(svk_http_error($r['code'])); }
    $j = json_decode($r['body'], true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du service.')); }
    return $j;
}

/** XML reçu → DOMDocument, sans DTD ni entités (XXE) */
function svk_xml(string $xml): DOMDocument
{
    require_once __DIR__ . '/xml_sur.php';
    if (preg_match('/<!(DOCTYPE|ENTITY)/i', $xml) || !xml_encoding_plain($xml)) { throw new RuntimeException(i18n_t('Réponse XML refusée : elle déclare des entités (sécurité).')); }
    $d = new DOMDocument();
    $old = libxml_use_internal_errors(true);
    $ok = $xml !== '' && $d->loadXML($xml, LIBXML_NONET | LIBXML_NOCDATA | LIBXML_COMPACT);
    libxml_clear_errors(); libxml_use_internal_errors($old);
    if (!$ok || !$d->documentElement) { throw new RuntimeException(i18n_t('Réponse XML illisible.')); }
    return $d;
}

/** un texte reçu d'un service : sans caractères de contrôle, borné (il sera échappé à l'affichage) */
function svk_txt(mixed $v, int $max = 500): string
{
    $s = is_scalar($v) ? (string) $v : '';
    $s = preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/u', '', $s) ?? '';
    return mb_substr(trim($s), 0, $max);
}
