<?php
declare(strict_types=1);

/**
 * 🖌 Carte à dessiner — les données des fonctions 10 (flux WFS, WMTS, tuiles vectorielles) et 12 (question SQL).
 * Écrans : assets/js/heritage-carte-donnees-ui.js. Rien n'est écrit dans la base de la famille, et cette base n'est jamais ouverte ici.
 *
 *  POST carte_donnees {op:
 *    'sql',   sql, layers: [{name, features}], max}   → {ok, columns, rows, truncated, ms} : lecture seule, dans un PHP à part
 *                                                        (lib/carte_sql_enfant.php : base en mémoire, 8 s et 384 Mo au plus) ;
 *    'flux',  url, kind: 'xml'|'json'|'texte'          → {ok, text, url, type} ;
 *    'tuiles', urls: [24 au plus, même site]           → {ok, tiles: [base64 | null], errors} }
 *  Toujours en POST : le mode consultation et les invités sont donc refusés avant d'arriver ici (kiosk_guard), et le jeton est vérifié.
 *  Réseau : seulement au clic du propriétaire ; http(s), adresses publiques (link_safe_resolve : adresse vérifiée puis figée, revérifiée à
 *  chaque redirection), 25 s, 25 Mo (3 Mo par tuile), jamais une page web. Essais : GENEALOGY_TEST=1 + LCNDA_TEST_FLUX_ORIGIN=http://127.0.0.1:port.
 */

const CD_UA = 'client-carte/1.0 (lecture de flux geographiques OGC, au clic de la personne)'; // neutre : ni nom, ni projet, ni adresse de la famille
const CD_SQL_TIME = 8;

/** pose la question dans le petit PHP à part (il ne peut ouvrir aucun dossier que celui du programme) */
function cd_child(array $in, int $seconds): array
{
    require_once __DIR__ . '/website_php.php';
    if (!function_exists('proc_open')) { throw new RuntimeException(i18n_t('Cette installation ne permet pas de lancer un calcul à part.')); }
    $php = website_php_binary(); if (!$php) { throw new RuntimeException(i18n_t('Le programme PHP est introuvable : la question ne peut pas être posée.')); }
    $script = (string) realpath(__DIR__ . '/carte_sql_enfant.php'); $outFile = (string) tempnam(sys_get_temp_dir(), 'lcnda-cd-');
    $json = json_encode($in, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION); unset($in);
    try {
        $args = [$php, '-n', ...website_php_runtime_args($php), '-d', 'memory_limit=384M', '-d', 'display_errors=0', '-d', 'enable_dl=0', '-d', 'allow_url_fopen=0', '-d', 'max_execution_time=' . ($seconds + 2),
            '-d', 'open_basedir=' . website_php_ini(dirname($script)), '-d', 'disable_functions=exec,shell_exec,system,passthru,proc_open,popen,curl_exec,curl_multi_exec,fsockopen,pfsockopen,stream_socket_client,mail', $script];
        $proc = @proc_open($args, [0 => ['pipe', 'r'], 1 => ['file', $outFile, 'w'], 2 => ['file', PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null', 'w']], $pipes, null, null, ['bypass_shell' => true, 'suppress_errors' => true]);
        if (!is_resource($proc)) { throw new RuntimeException(i18n_t('Cette installation ne permet pas de lancer un calcul à part.')); }
        for ($o = 0, $n = strlen($json); $o < $n;) { $w = @fwrite($pipes[0], substr($json, $o, 1 << 20)); if (!$w) { break; } $o += $w; }
        fclose($pipes[0]); unset($json);
        $end = microtime(true) + $seconds; $late = false;
        while (proc_get_status($proc)['running']) { if (microtime(true) > $end) { $late = true; proc_terminate($proc, 9); break; } usleep(15000); }
        proc_close($proc);
        if ($late) { throw new LcndaBadInput(i18n_t('Arrêté au bout de {n} secondes : la demande est trop longue. Ajoute une condition (WHERE, ON) ou prends moins de lignes.', ['n' => (string) $seconds])); }
        $r = json_decode((string) file_get_contents($outFile), true);
        if (!is_array($r)) { throw new LcndaBadInput(i18n_t('Le calcul s’est arrêté : trop de données ou de mémoire.')); }
        if (isset($r['error'])) { throw new LcndaBadInput(i18n_t((string) $r['error'], array_map('strval', array_filter((array) ($r['vars'] ?? []), 'is_scalar')))); }
        return $r;
    } finally { @unlink($outFile); }
}

function cd_test_ok(string $url): bool
{
    $o = (string) getenv('LCNDA_TEST_FLUX_ORIGIN');
    return getenv('GENEALOGY_TEST') === '1' && preg_match('#^http://127\.0\.0\.1:\d{2,5}$#', $o) === 1 && str_starts_with($url, $o . '/');
}
/** GET d'une adresse publique → [contenu, adresse finale, type] */
function cd_get(string $url, int $max, int $timeout = 25): array
{
    if (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) { throw new RuntimeException(i18n_t('Mode consultation : rien n’est envoyé à un site extérieur.')); }
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Téléchargement impossible : PHP n’a pas l’extension curl.')); }
    $refused = i18n_t('Adresse refusée : seulement une adresse publique en http ou https.'); $end = microtime(true) + $timeout;
    for ($hop = 0; $hop < 5; $hop++) {
        if (strlen($url) > 4000 || !preg_match('#^https?://[^\s<>"\'\\\\]+$#i', $url)) { throw new LcndaBadInput($refused); }
        $resolve = cd_test_ok($url) ? '' : link_safe_resolve($url); if ($resolve === null) { throw new LcndaBadInput(link_refused_text()); }
        $body = ''; $too = false; $ch = curl_init($url);
        curl_setopt_array($ch, ($resolve !== '' ? [CURLOPT_RESOLVE => [$resolve]] : []) + [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_PROXY => '', CURLOPT_NOPROXY => '*',
            CURLOPT_CONNECTTIMEOUT => 8, CURLOPT_TIMEOUT => max(1, (int) ceil($end - microtime(true))), CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS, CURLOPT_USERAGENT => CD_UA, CURLOPT_ENCODING => '',
            CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$too, $max) { if (strlen($body) + strlen($chunk) > $max) { $too = true; return 0; } $body .= $chunk; return strlen($chunk); }] + lcnda_curl_tls());
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: ''); $type = strtolower((string) (curl_getinfo($ch, CURLINFO_CONTENT_TYPE) ?: '')); $err = curl_errno($ch) ? (string) curl_strerror(curl_errno($ch)) : '';
        unset($ch);
        if ($too) { throw new LcndaBadInput(i18n_t('Réponse trop grosse ({n} Mo au plus) : rapproche-toi, ou demande moins d’éléments.', ['n' => (string) round($max / 1048576)])); }
        if (in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '') { $url = link_absolute_url($url, $loc); continue; }
        if ($code === 0 || $err !== '') { throw new LcndaBadInput(i18n_t('Le site ne répond pas : {err}', ['err' => $err !== '' ? $err : '—'])); }
        if ($code < 200 || $code >= 300) { throw new LcndaBadInput(i18n_t('Le site répond {code}.', ['code' => (string) $code])); }
        return [$body, $url, $type];
    }
    throw new LcndaBadInput(i18n_t('Trop de redirections.'));
}

function cd_api_post(array $d): array
{
    @set_time_limit(90);
    switch ((string) ($d['op'] ?? '')) {
        case 'sql':
            $layers = []; $names = [];
            foreach (array_slice(is_array($d['layers'] ?? null) ? $d['layers'] : [], 0, 40) as $L) {
                $n = is_array($L) ? mb_substr(trim((string) ($L['name'] ?? '')), 0, 60) : ''; if ($n === '' || str_starts_with(strtolower($n), 'sqlite_') || isset($names[mb_strtolower($n)])) { continue; }
                $names[mb_strtolower($n)] = 1; $layers[] = ['name' => $n, 'features' => array_slice(is_array($L['features'] ?? null) ? $L['features'] : [], 0, 100000)];
            }
            $t = microtime(true); $r = cd_child(['sql' => (string) ($d['sql'] ?? ''), 'max' => (int) ($d['max'] ?? 5000), 'layers' => $layers], CD_SQL_TIME);
            return $r + ['ms' => (int) round((microtime(true) - $t) * 1000)];
        case 'flux':
            $kind = (string) ($d['kind'] ?? 'xml'); [$b, $u, $type] = cd_get(trim((string) ($d['url'] ?? '')), 25_000_000);
            if (!mb_check_encoding($b, 'UTF-8')) { $b = preg_match('/^[^>]{0,200}encoding=["\'](iso-8859-1|windows-1252|latin1)/i', $b) ? mb_convert_encoding($b, 'UTF-8', 'Windows-1252') : mb_convert_encoding($b, 'UTF-8', 'UTF-8'); }
            $h = ltrim($b, "\xEF\xBB\xBF \t\r\n");
            if (preg_match('/^<(!doctype\s+html|html)/i', $h) || ($kind === 'json' && !preg_match('/^[{\[]/', $h) && !str_starts_with($h, '<')) || ($kind === 'xml' && !str_starts_with($h, '<'))) { throw new LcndaBadInput(i18n_t('Cette adresse ne répond pas comme un service de cartes (elle donne une page web).')); }
            return ['ok' => true, 'text' => $b, 'url' => $u, 'type' => $type];
        case 'tuiles':
            $urls = array_values(array_filter(array_slice(is_array($d['urls'] ?? null) ? $d['urls'] : [], 0, 24), 'is_string')); $tiles = []; $errors = []; $total = 0; $end = microtime(true) + 60;
            $site = static fn(string $u): string => strtolower((string) parse_url($u, PHP_URL_SCHEME) . '://' . parse_url($u, PHP_URL_HOST));
            foreach ($urls as $u) {
                if ($site($u) !== $site($urls[0]) || microtime(true) > $end) { $tiles[] = null; continue; }
                try { [$b] = cd_get($u, 3_000_000, 15); $total += strlen($b); if ($total > 25_000_000) { throw new LcndaBadInput(i18n_t('Réponse trop grosse ({n} Mo au plus) : rapproche-toi, ou demande moins d’éléments.', ['n' => '25'])); } $tiles[] = base64_encode($b); }
                catch (LcndaBadInput $e) { $tiles[] = null; $errors[$e->getMessage()] = 1; if (count($errors) > 3) { break; } }
            }
            if (!array_filter($tiles) && $errors) { throw new LcndaBadInput((string) array_key_first($errors)); }
            return ['ok' => true, 'tiles' => $tiles, 'errors' => array_keys($errors)];
    }
    throw new LcndaBadInput(i18n_t('Demande inconnue.'));
}
