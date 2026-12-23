<?php
/**
 * Faux Internet pour tests/test-audit-10.js : php -d disable_functions=curl_init,… -d auto_prepend_file=ce_fichier
 * FAUX_RESEAU/scene.json : {"mode":"hors|coupe|html|vide|obj|liste|429|500|ok", "body":"…", "type":"…", "rules":[{"match":"bout d'adresse", "body":"…"|"file":"…", "code":200, "type":"…", "errno":0}]}
 * FAUX_RESEAU/appels.jsonl : une ligne par demande. Rien ne sort jamais de l'ordinateur.
 */
if (!function_exists('curl_init')) {
    final class FauxCurl { public string $url = ''; public array $o = []; public array $info = []; public int $errno = 0; }
    final class FauxMulti { public array $h = []; public array $done = []; public bool $ran = false; }
    function faux_scene(): array { $j = json_decode((string) @file_get_contents(getenv('FAUX_RESEAU') . '/scene.json'), true); return is_array($j) ? $j : ['mode' => 'hors']; }
    function faux_note(array $r): void { file_put_contents(getenv('FAUX_RESEAU') . '/appels.jsonl', json_encode($r, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . "\n", FILE_APPEND | LOCK_EX); }
    function faux_reponse(string $url): array
    {
        $s = faux_scene();
        foreach ($s['rules'] ?? [] as $r) {
            if (!str_contains(urldecode($url), (string) $r['match']) && !str_contains($url, (string) $r['match'])) { continue; }
            return [(int) ($r['code'] ?? 200), isset($r['file']) ? (string) file_get_contents($r['file']) : (string) ($r['body'] ?? ''), (string) ($r['type'] ?? 'application/json'), (int) ($r['errno'] ?? 0)];
        }
        return match ((string) ($s['mode'] ?? 'hors')) {
            'ok' => [200, (string) ($s['body'] ?? '{}'), (string) ($s['type'] ?? 'application/json'), 0],
            'html' => [200, "<!DOCTYPE html>\n<html><head><title>Connexion au wifi</title></head><body><h1>Bienvenue sur le wifi de l'hôtel</h1></body></html>\n", 'text/html; charset=utf-8', 0],
            'coupe' => [200, (string) ($s['body'] ?? '{"results":[{"na'), 'application/json', 18],
            'vide' => [200, '', 'application/json', 0], 'obj' => [200, '{}', 'application/json', 0], 'liste' => [200, '[]', 'application/json', 0],
            '429' => [429, '{"error":"too many requests"}', 'application/json', 0], '500' => [500, 'Internal Server Error', 'text/plain', 0],
            'enorme' => [200, str_repeat('A', (int) ($s['taille'] ?? 60_000_000)), 'text/plain', 0],
            default => [0, '', '', 6],
        };
    }
    function curl_init(?string $u = null) { $c = new FauxCurl(); $c->url = (string) $u; return $c; }
    function curl_setopt($c, $k, $v): bool { if ($k === CURLOPT_URL) { $c->url = (string) $v; } $c->o[$k] = $v; return true; }
    function curl_setopt_array($c, array $a): bool { foreach ($a as $k => $v) { curl_setopt($c, $k, $v); } return true; }
    function curl_exec($c)
    {
        [$code, $body, $type, $errno] = faux_reponse($c->url); $o = $c->o; $post = $o[CURLOPT_POSTFIELDS] ?? null;
        $file = isset($o[CURLOPT_INFILE]) && is_resource($o[CURLOPT_INFILE]) ? strlen((string) stream_get_contents($o[CURLOPT_INFILE])) : null;
        faux_note(['url' => $c->url, 'verb' => $o[CURLOPT_CUSTOMREQUEST] ?? ($post !== null || !empty($o[CURLOPT_POST]) ? 'POST' : 'GET'), 'post' => is_string($post) ? $post : ($post === null ? null : json_encode($post)), 'headers' => (array) ($o[CURLOPT_HTTPHEADER] ?? []), 'envoi' => $file]);
        $c->info = [CURLINFO_RESPONSE_CODE => $code, CURLINFO_CONTENT_TYPE => $type, CURLINFO_REDIRECT_URL => '', CURLINFO_CONTENT_LENGTH_DOWNLOAD => -1, CURLINFO_EFFECTIVE_URL => $c->url, CURLINFO_TOTAL_TIME => 0.1, CURLINFO_SIZE_DOWNLOAD => strlen($body)];
        if (isset($o[CURLOPT_HEADERFUNCTION]) && $code > 0) { foreach (["HTTP/1.1 $code X\r\n", "Content-Type: $type\r\n", "\r\n"] as $l) { $o[CURLOPT_HEADERFUNCTION]($c, $l); } }
        $c->errno = $errno;
        if (!empty($o[CURLOPT_FAILONERROR]) && $code >= 400) { $c->errno = 22; return false; }
        if (!empty($o[CURLOPT_NOBODY])) { return $errno === 0; }
        $out = ''; $wf = $o[CURLOPT_WRITEFUNCTION] ?? null; $fh = $o[CURLOPT_FILE] ?? null; $pf = $o[CURLOPT_PROGRESSFUNCTION] ?? null; $n = 0;
        foreach ($body === '' ? [] : str_split($body, 16384) as $x) {
            $n += strlen($x);
            if ($wf) { if ($wf($c, $x) !== strlen($x)) { $c->errno = 23; return false; } } elseif ($fh) { fwrite($fh, $x); } else { $out .= $x; }
            if ($pf && $pf($c, 0, $n, 0, 0)) { $c->errno = 42; return false; }
        }
        return $c->errno ? false : (!empty($o[CURLOPT_RETURNTRANSFER]) && !$wf && !$fh ? $out : true);
    }
    function curl_getinfo($c, ?int $k = null) { if ($k === null) { return ['http_code' => $c->info[CURLINFO_RESPONSE_CODE] ?? 0, 'url' => $c->url]; } $v = $c->info[$k] ?? 0; return $v === '' ? ($k === CURLINFO_REDIRECT_URL ? false : null) : $v; }
    function curl_errno($c): int { return $c->errno; }
    function curl_error($c): string { return $c->errno === 22 ? 'The requested URL returned error: ' . $c->info[CURLINFO_RESPONSE_CODE] : ($c->errno ? (string) curl_strerror($c->errno) : ''); }
    function curl_close($c): void {}
    function curl_reset($c): void { $c->o = []; }
    function curl_multi_init() { return new FauxMulti(); }
    function curl_multi_add_handle($m, $c): int { $m->h[] = $c; return 0; }
    function curl_multi_exec($m, &$running): int { if (!$m->ran) { $m->ran = true; foreach ($m->h as $c) { curl_exec($c); $m->done[] = ['msg' => CURLMSG_DONE, 'result' => $c->errno, 'handle' => $c]; } } $running = 0; return CURLM_OK; }
    function curl_multi_select($m, float $t = 1.0): int { return 0; }
    function curl_multi_info_read($m, &$q = 0) { return array_shift($m->done) ?? false; }
    function curl_multi_remove_handle($m, $c): int { return 0; }
    function curl_multi_close($m): void {}
    function curl_multi_getcontent($c): ?string { return ''; }
    // les noms de sites : inconnus quand la scène est « hors » (sauf "noms":true) ou cités dans "disparus"
    function faux_nom(string $h): ?string { faux_note(['nom' => $h]); $s = faux_scene(); if (in_array($h, $s['disparus'] ?? [], true) || (($s['mode'] ?? 'hors') === 'hors' && empty($s['noms']))) { return null; } return '93.184.216.34'; }
    function gethostbynamel(string $h) { $ip = faux_nom($h); return $ip === null ? false : [$ip]; }
    function gethostbyname(string $h): string { return faux_nom($h) ?? $h; }
    function dns_get_record(string $h, int $t = DNS_ANY, &$a = null, &$b = null, bool $r = false) { $ip = faux_nom($h); return $ip === null ? false : (($t & DNS_A) ? [['ip' => $ip]] : []); }
    function stream_socket_client(string $a, &$e = null, &$m = null, ?float $t = null, int $f = STREAM_CLIENT_CONNECT, $c = null) { faux_note(['prise' => $a]); $e = 111; $m = 'refusé'; return false; }
    function fsockopen(string $h, int $p = -1, &$e = null, &$m = null, ?float $t = null) { faux_note(['prise' => "$h:$p"]); $e = 111; return false; }
    final class FauxFlux { public $context; function stream_open($p, $m, $o, &$x): bool { faux_note(['url' => $p]); return false; } function url_stat($p, $f) { return false; } }
    foreach (['http', 'https'] as $w) { stream_wrapper_unregister($w); stream_wrapper_register($w, 'FauxFlux', STREAM_IS_URL); }
}
