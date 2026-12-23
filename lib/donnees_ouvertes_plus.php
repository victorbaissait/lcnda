<?php
declare(strict_types=1);

/**
 * 🧭 Données ouvertes en plus (docs/design/donnees-ouvertes-plus.html) — la partie serveur.
 *
 * Ce qui demande Internet se fait SEULEMENT sur un clic (POST), jamais pour un invité ni en mode consultation, et la réponse est gardée
 * sur l'ordinateur (dossier « cache/donnees-ouvertes-plus » des données de l'app) : la deuxième fois, et sans Internet, elle revient.
 * Seuls ces sites sont appelés : www.wikidata.org (API, CC0), commons.wikimedia.org et upload.wikimedia.org (enregistrements de Lingua Libre,
 * licence lue pour CHAQUE fichier), ws-export.wmcloud.org (l'export EPUB officiel de Wikisource). Aucune donnée de la généalogie n'est
 * envoyée : seulement le code INSEE ou le nom d'une commune, un mot à prononcer, le titre d'un livre.
 *
 *  - POST dop_wd_names {insee}            🗣️ noms de la commune dans les langues régionales (Wikidata : libellés, P1448, P1705)
 *  - POST dop_audio {word, lang}          🔊 un enregistrement de Lingua Libre (Wikimedia Commons) → gardé dans le cache
 *  - GET  dop_audio_file&f=               🔊 le fichier gardé (lecture seule)
 *  - POST dop_book_fetch {lang, page, title, author}   📚 un livre de Wikisource (export EPUB officiel) → rangé dans 📖 Ma liseuse (i2a_books)
 *  - POST dop_book_undo {id}              ↶ le livre retiré de la liseuse (seulement s'il vient d'être ajouté ici)
 *  - POST dop_cache_clear · dop_cache_restore {token}
 *  - GET  dop_cache&kind=&key=            ce qui est déjà gardé (jamais le réseau)
 *  - GET  dop_about                       sources, licences, cache, packs de la BDNB installés
 *  - GET  dop_house&person_id=            🏠 les maisons de la personne (adresses de ses faits) et leur âge (BDNB, pack du département installé)
 *  - GET  dop_bdnb&insee=&address=        🏠 une adresse dans le pack installé
 *  - GET  dop_occupations                 🧑‍🏭 les métiers écrits dans la base (intitulé, nombre ; jamais de nom)
 * Essais : GENEALOGY_TEST=1 + LCNDA_TEST_DOP_DIR (un fichier <étape> par appel ; calls.log) à la place du réseau ; fichier absent = hors ligne.
 */

const DOP_UA = 'LCNDA-genealogie/1.0 (logiciel libre de genealogie ; recherche a la demande, sur un clic)';
const DOP_HOSTS = ['www.wikidata.org', 'commons.wikimedia.org', 'upload.wikimedia.org', 'ws-export.wmcloud.org'];
const DOP_TTL = ['names' => 180 * 86400, 'audio' => 365 * 86400];
const DOP_REG_LANGS = ['br', 'oc', 'eu', 'ca', 'co', 'gsw', 'frp', 'pcd', 'wa', 'nrm', 'vls', 'lij', 'pms', 'de', 'it', 'rm'];
const DOP_LL_LANGS = ['fra' => 'Q150', 'bre' => 'Q12107', 'oci' => 'Q14185', 'eus' => 'Q8752', 'cat' => 'Q7026', 'cos' => 'Q33111', 'gsw' => 'Q131339', 'frp' => 'Q15087',
    'pcd' => 'Q34024', 'wln' => 'Q34219', 'deu' => 'Q188', 'ita' => 'Q652', 'spa' => 'Q1321', 'por' => 'Q5146', 'nld' => 'Q7411', 'pol' => 'Q809', 'eng' => 'Q1860'];
const DOP_BOOK_MAX = 60 * 1024 * 1024;
const DOP_AUDIO_MAX = 4 * 1024 * 1024;

/** un invité (réseau local) ou le mode consultation : rien ne part sur Internet, rien n'est écrit */
function dop_guest(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null);
}

/* ═════════════ le cache ═════════════ */
function dop_cache_dir(bool $create = false): string
{
    $d = rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : (defined('DATA_DIR') ? DATA_DIR : sys_get_temp_dir())), '/') . '/cache/donnees-ouvertes-plus';
    if ($create && !is_dir($d)) { @mkdir($d, 0775, true); }
    return $d;
}
function dop_cache_get(string $key): ?array
{
    $f = dop_cache_dir() . '/' . sha1($key) . '.json';
    if (!is_file($f)) { return null; }
    $j = json_decode((string) @file_get_contents($f), true);
    return is_array($j) && isset($j['data']) && is_array($j['data']) ? $j : null;
}
function dop_cache_put(string $key, array $data): void
{
    @file_put_contents(dop_cache_dir(true) . '/' . sha1($key) . '.json', json_encode(['key' => $key, 'at' => time(), 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}
function dop_cached(string $kind, string $key, callable $make): array
{
    $key = $kind . ':' . $key;
    $c = dop_cache_get($key);
    if ($c && (int) $c['at'] > time() - (DOP_TTL[$kind] ?? 90 * 86400)) { return $c['data'] + ['cached' => true, 'fetched_at' => (int) $c['at']]; }
    try { $data = $make(); }
    catch (LcndaBadInput $e) { throw $e; }
    catch (Throwable $e) {
        if ($c) { return $c['data'] + ['cached' => true, 'stale' => true, 'fetched_at' => (int) $c['at']]; }
        return ['ok' => false, 'offline' => true, 'message' => $e->getMessage()];
    }
    dop_cache_put($key, $data);
    return $data + ['cached' => false, 'fetched_at' => time()];
}

/* ═════════════ le réseau (seulement 4 sites) ═════════════ */
function dop_test_dir(): string
{
    $dir = (string) getenv('LCNDA_TEST_DOP_DIR');
    return getenv('GENEALOGY_TEST') === '1' && $dir !== '' ? $dir : '';
}
function dop_http(string $step, string $url, int $max = 6_000_000, string $accept = 'application/json'): string
{
    $host = strtolower((string) parse_url($url, PHP_URL_HOST));
    if (!in_array($host, DOP_HOSTS, true) || !str_starts_with($url, 'https://')) { throw new RuntimeException(i18n_t('Adresse refusée.')); }
    if (($dir = dop_test_dir()) !== '') {
        @file_put_contents($dir . '/calls.log', $step . ' ' . $url . "\n", FILE_APPEND);
        $f = $dir . '/' . preg_replace('/[^A-Za-z0-9_.-]/', '', $step);
        if (!is_file($f)) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.')); }
        return (string) file_get_contents($f);
    }
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Recherche impossible : PHP n’a pas l’extension curl.')); }
    for ($hop = 0; $hop < 4; $hop++) {
        $body = ''; $too = false;
        $ch = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 120, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_USERAGENT => DOP_UA, CURLOPT_HTTPHEADER => ['Accept: ' . $accept],
            CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$too, $max) { $body .= $chunk; if (strlen($body) > $max) { $too = true; return 0; } return strlen($chunk); }]
            + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $loc = (string) (curl_getinfo($ch, CURLINFO_REDIRECT_URL) ?: ''); $err = curl_errno($ch) ? curl_strerror(curl_errno($ch)) : '';
        unset($ch);
        if ($too) { throw new RuntimeException(i18n_t('Réponse trop grosse.')); }
        if (in_array($code, [301, 302, 303, 307, 308], true) && $loc !== '') {
            // une redirection reste sur les mêmes sites (l'export de Wikisource renvoie parfois vers son fichier)
            if (!in_array(strtolower((string) parse_url($loc, PHP_URL_HOST)), DOP_HOSTS, true) || !str_starts_with($loc, 'https://')) { throw new RuntimeException(i18n_t('Adresse refusée.')); }
            $url = $loc; continue;
        }
        if ($code === 0) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.') . ($err !== '' ? " ({$err})" : '')); }
        if ($code === 429 || $code === 503 || $code === 504) { throw new RuntimeException(i18n_t('Le site est très demandé en ce moment : réessaie dans une minute.')); }
        if ($code < 200 || $code >= 300) { throw new RuntimeException(i18n_t('Le site répond {code}.', ['code' => (string) $code])); }
        if ($err !== '') { throw new RuntimeException(i18n_t('Téléchargement interrompu : réessaie.')); } // « 200 », puis la connexion est tombée : ce n'est pas le fichier entier
        return $body;
    }
    throw new RuntimeException(i18n_t('Trop de redirections.'));
}
function dop_json(string $step, string $url): array
{
    $j = json_decode(dop_http($step, $url), true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du site.')); }
    if (isset($j['error']['info'])) { throw new RuntimeException(mb_substr((string) $j['error']['info'], 0, 200)); }
    return $j;
}
function dop_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    if (class_exists('Normalizer')) { $s = (string) preg_replace('/\p{Mn}+/u', '', (string) Normalizer::normalize($s, Normalizer::FORM_D)); }
    else { $s = strtr($s, ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ñ' => 'n']); }
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', str_replace(['œ', 'æ', 'ß', '’', "'"], ['oe', 'ae', 'ss', ' ', ' '], $s)));
}
function dop_insee(mixed $v): string
{
    $s = strtoupper(trim((string) $v));
    return preg_match('/^(\d[\dAB]\d{3})$/', $s) ? $s : '';
}

/* ═════════════ 🗣️ noms régionaux (Wikidata, CC0) ═════════════ */
function dop_wd_names(array $d): array
{
    $insee = dop_insee($d['insee'] ?? '');
    if ($insee === '') { throw new LcndaBadInput(i18n_t('Il manque le code de la commune.')); }
    return dop_cached('names', $insee, static function () use ($insee): array {
        $s = dop_json('wd_search', 'https://www.wikidata.org/w/api.php?' . http_build_query(['action' => 'query', 'list' => 'search', 'srsearch' => 'haswbstatement:P374=' . $insee, 'srlimit' => 3, 'format' => 'json', 'formatversion' => '2']));
        $q = (string) ($s['query']['search'][0]['title'] ?? '');
        if (!preg_match('/^Q\d+$/', $q)) { return ['ok' => true, 'insee' => $insee, 'q' => '', 'names' => []]; }
        $e = dop_json('wd_entity', 'https://www.wikidata.org/w/api.php?' . http_build_query(['action' => 'wbgetentities', 'ids' => $q, 'props' => 'labels|claims', 'languages' => implode('|', array_merge(['fr'], DOP_REG_LANGS)), 'format' => 'json', 'formatversion' => '2']));
        $ent = $e['entities'][$q] ?? [];
        $fr = (string) ($ent['labels']['fr']['value'] ?? '');
        $names = [];
        foreach (DOP_REG_LANGS as $l) { $v = (string) ($ent['labels'][$l]['value'] ?? ''); if ($v !== '' && dop_fold($v) !== dop_fold($fr)) { $names[$l] = $v; } }
        foreach (['P1448', 'P1705'] as $p) {
            foreach ($ent['claims'][$p] ?? [] as $c) {
                $t = $c['mainsnak']['datavalue']['value'] ?? null;
                if (is_array($t) && in_array($t['language'] ?? '', DOP_REG_LANGS, true) && !isset($names[$t['language']]) && dop_fold((string) $t['text']) !== dop_fold($fr)) { $names[(string) $t['language']] = mb_substr((string) $t['text'], 0, 120); }
            }
        }
        return ['ok' => true, 'insee' => $insee, 'q' => $q, 'fr' => $fr, 'names' => $names, 'source' => ['label' => 'Wikidata', 'licence' => 'CC0 1.0', 'url' => 'https://www.wikidata.org/wiki/' . $q]];
    });
}

/* ═════════════ 🔊 Lingua Libre (Wikimedia Commons) ═════════════ */
/** « LL-Q150 (fra)-Pseudo-Mot.wav » → [q, iso, speaker, word] ; null sinon (même règle que app-donnees-ouvertes-plus-core.js llParse) */
function dop_ll_parse(string $title): ?array
{
    if (!preg_match('/^(?:File:)?LL-(Q\d+)(?: \(([a-z]{3})\))?-([^-]+(?:-[^-]+)*?)-(.+)\.(wav|ogg|flac|mp3)$/i', trim($title), $m)) { return null; }
    return ['q' => $m[1], 'iso' => strtolower($m[2]), 'speaker' => $m[3], 'word' => $m[4], 'ext' => strtolower($m[5])];
}
function dop_licence_ok(string $s): bool
{
    $s = trim($s);
    return (bool) preg_match('/^(cc0|cc[- ]by(-sa)?([- ]\d(\.\d)?)?|public domain|pd\b)/i', $s) && !preg_match('/\b(nc|nd)\b|-nc|-nd/i', $s);
}
function dop_audio(array $d): array
{
    $word = trim(mb_substr(safe_text($d['word'] ?? ''), 0, 80));
    $lang = (string) ($d['lang'] ?? 'fra');
    if ($word === '' || !isset(DOP_LL_LANGS[$lang])) { throw new LcndaBadInput(i18n_t('Il manque le mot à écouter.')); }
    $word = (string) preg_replace('/\s*[,(].*$/u', '', $word);
    return dop_cached('audio', $lang . ':' . dop_fold($word), static function () use ($word, $lang): array {
        $s = dop_json('ll_search', 'https://commons.wikimedia.org/w/api.php?' . http_build_query(['action' => 'query', 'list' => 'search', 'srnamespace' => 6, 'srlimit' => 30,
            'srsearch' => 'intitle:"' . str_replace('"', '', $word) . '" intitle:"LL-' . DOP_LL_LANGS[$lang] . '"', 'format' => 'json', 'formatversion' => '2']));
        $want = dop_fold($word); $hits = [];
        foreach ($s['query']['search'] ?? [] as $h) { $p = dop_ll_parse((string) ($h['title'] ?? '')); if ($p && $p['q'] === DOP_LL_LANGS[$lang] && dop_fold($p['word']) === $want) { $hits[] = (string) $h['title']; } }
        sort($hits);
        foreach (array_slice($hits, 0, 4) as $i => $title) {
            $ii = dop_json('ll_info' . ($i ?: ''), 'https://commons.wikimedia.org/w/api.php?' . http_build_query(['action' => 'query', 'titles' => $title, 'prop' => 'imageinfo', 'iiprop' => 'url|extmetadata|size|mime', 'format' => 'json', 'formatversion' => '2']));
            $inf = $ii['query']['pages'][0]['imageinfo'][0] ?? null;
            if (!is_array($inf)) { continue; }
            $lic = trim(strip_tags((string) ($inf['extmetadata']['LicenseShortName']['value'] ?? '')));
            if (!dop_licence_ok($lic)) { continue; } // seulement domaine public, CC0, CC BY, CC BY-SA
            $url = (string) ($inf['url'] ?? '');
            if (!str_starts_with($url, 'https://upload.wikimedia.org/') || (int) ($inf['size'] ?? 0) > DOP_AUDIO_MAX) { continue; }
            $p = dop_ll_parse($title);
            $bytes = dop_http('ll_file' . ($i ?: ''), $url, DOP_AUDIO_MAX, 'audio/*');
            $name = sha1($url) . '.' . $p['ext'];
            $dir = dop_cache_dir(true) . '/audio'; if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
            @file_put_contents($dir . '/' . $name, $bytes, LOCK_EX);
            return ['ok' => true, 'word' => $word, 'lang' => $lang, 'file' => $name, 'title' => $title, 'speaker' => $p['speaker'],
                'artist' => mb_substr(trim(strip_tags((string) ($inf['extmetadata']['Artist']['value'] ?? $p['speaker']))), 0, 120), 'licence' => $lic,
                'licence_url' => (string) ($inf['extmetadata']['LicenseUrl']['value'] ?? ''), 'page' => 'https://commons.wikimedia.org/wiki/' . rawurlencode(str_replace(' ', '_', $title))];
        }
        return ['ok' => true, 'word' => $word, 'lang' => $lang, 'file' => '', 'none' => true];
    });
}
function dop_audio_file(array $q): never
{
    $f = (string) ($q['f'] ?? '');
    if (!preg_match('/^[0-9a-f]{40}\.(wav|ogg|flac|mp3)$/', $f) || !is_file($p = dop_cache_dir() . '/audio/' . $f)) { json_response(['error' => i18n_t('Enregistrement introuvable.')], 404); }
    $type = ['wav' => 'audio/wav', 'ogg' => 'audio/ogg', 'flac' => 'audio/flac', 'mp3' => 'audio/mpeg'][pathinfo($f, PATHINFO_EXTENSION)];
    header('Content-Type: ' . $type);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=86400');
    header('Content-Length: ' . (string) filesize($p));
    readfile($p);
    exit;
}

/* ═════════════ 📚 livres libres → 📖 Ma liseuse ═════════════ */
function dop_book_fetch(PDO $pdo, array $d): array
{
    $lang = (string) ($d['lang'] ?? 'fr');
    $page = trim(mb_substr(safe_text($d['page'] ?? ''), 0, 250));
    if (!preg_match('/^[a-z]{2,3}$/', $lang) || $page === '' || str_contains($page, '/')) { throw new LcndaBadInput(i18n_t('Il manque le titre du livre.')); }
    require_once __DIR__ . '/inattendues_2a.php';
    $url = 'https://ws-export.wmcloud.org/?' . http_build_query(['lang' => $lang, 'page' => str_replace(' ', '_', $page), 'format' => 'epub-3']);
    $bytes = dop_http('ws_export', $url, DOP_BOOK_MAX, 'application/epub+zip');
    if (!str_starts_with($bytes, "PK\x03\x04")) { throw new RuntimeException(i18n_t('Wikisource n’a pas renvoyé un livre EPUB : réessaie plus tard.')); }
    i2a_ensure($pdo);
    $hash = sha1($bytes);
    $ex = $pdo->prepare('SELECT id, removed_at FROM i2a_books WHERE fhash=? ORDER BY id LIMIT 1'); $ex->execute([$hash]); $old = $ex->fetch(PDO::FETCH_ASSOC); $ex->closeCursor();
    if ($old) {
        $was = (string) $old['removed_at'];
        $pdo->prepare("UPDATE i2a_books SET removed_at='' WHERE id=?")->execute([(int) $old['id']]);
        return ['ok' => true, 'id' => (int) $old['id'], 'dup' => $was === '', 'restored' => $was !== ''];
    }
    $dir = MEDIA_DIR . '/livres'; if (!is_dir($dir)) { @mkdir($dir, 0775, true); }
    $rel = 'livres/' . substr($hash, 0, 24) . '.epub';
    if (@file_put_contents(MEDIA_DIR . '/' . $rel, $bytes, LOCK_EX) === false) { throw new RuntimeException(i18n_t('Enregistrement impossible.')); }
    $title = i2a_txt($d['title'] ?? $page, 200); $author = i2a_txt($d['author'] ?? '', 200);
    $pdo->prepare('INSERT INTO i2a_books(kind, title, author, path, fhash, size, reason) VALUES(?,?,?,?,?,?,?)')->execute(['epub', $title !== '' ? $title : $page, $author, $rel, $hash, strlen($bytes), i2a_txt(i18n_t('Livres libres'), 60)]);
    return ['ok' => true, 'id' => (int) $pdo->lastInsertId(), 'dup' => false, 'source' => ['label' => 'Wikisource', 'licence' => i18n_t('domaine public ; mise en forme CC BY-SA 4.0'), 'url' => 'https://' . $lang . '.wikisource.org/wiki/' . rawurlencode(str_replace(' ', '_', $page))]];
}
function dop_book_undo(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if ($id <= 0) { throw new LcndaBadInput(i18n_t('Livre introuvable.')); }
    require_once __DIR__ . '/inattendues_2a.php';
    i2a_ensure($pdo);
    $pdo->prepare("UPDATE i2a_books SET removed_at=CURRENT_TIMESTAMP WHERE id=? AND removed_at=''")->execute([$id]);
    return ['ok' => true];
}

/* ═════════════ cache : vider, remettre ═════════════ */
function dop_cache_info(): array
{
    $n = 0; $b = 0;
    foreach (array_merge(glob(dop_cache_dir() . '/*.json') ?: [], glob(dop_cache_dir() . '/audio/*') ?: []) as $f) { $n++; $b += (int) @filesize($f); }
    return ['count' => $n, 'bytes' => $b];
}
function dop_cache_clear(): array
{
    $dir = dop_cache_dir(true); $trash = $dir . '/.trash';
    foreach (glob($trash . '/*/{*.json,audio/*}', GLOB_BRACE) ?: [] as $f) { @unlink($f); }
    foreach (glob($trash . '/*/audio', GLOB_ONLYDIR) ?: [] as $x) { @rmdir($x); }
    foreach (glob($trash . '/*', GLOB_ONLYDIR) ?: [] as $x) { @rmdir($x); }
    $token = bin2hex(random_bytes(6)); $to = $trash . '/' . $token; @mkdir($to . '/audio', 0775, true);
    $n = 0;
    foreach (glob($dir . '/*.json') ?: [] as $f) { if (@rename($f, $to . '/' . basename($f))) { $n++; } }
    foreach (glob($dir . '/audio/*') ?: [] as $f) { if (@rename($f, $to . '/audio/' . basename($f))) { $n++; } }
    return ['ok' => true, 'removed' => $n, 'token' => $token];
}
function dop_cache_restore(array $d): array
{
    $token = (string) ($d['token'] ?? '');
    if (!preg_match('/^[0-9a-f]{12}$/', $token)) { throw new LcndaBadInput(i18n_t('Inconnu.')); }
    $dir = dop_cache_dir(true); $from = $dir . '/.trash/' . $token; $n = 0;
    if (!is_dir($dir . '/audio')) { @mkdir($dir . '/audio', 0775, true); }
    foreach (glob($from . '/*.json') ?: [] as $f) { if (@rename($f, $dir . '/' . basename($f))) { $n++; } }
    foreach (glob($from . '/audio/*') ?: [] as $f) { if (@rename($f, $dir . '/audio/' . basename($f))) { $n++; } }
    @rmdir($from . '/audio'); @rmdir($from);
    return ['ok' => true, 'restored' => $n];
}
/** GET dop_cache&kind=names|audio&key= : la réponse gardée, sans jamais demander au réseau */
function dop_cache_peek(array $q): array
{
    $kind = (string) ($q['kind'] ?? '');
    if ($kind === 'names') { $key = 'names:' . dop_insee($q['key'] ?? ''); }
    elseif ($kind === 'audio') { $l = (string) ($q['lang'] ?? 'fra'); $key = 'audio:' . (isset(DOP_LL_LANGS[$l]) ? $l : 'fra') . ':' . dop_fold(preg_replace('/\s*[,(].*$/u', '', safe_text($q['key'] ?? '')) ?? ''); }
    else { return ['cached' => false]; }
    $c = dop_cache_get($key);
    return $c ? $c['data'] + ['cached' => true, 'fetched_at' => (int) $c['at']] : ['cached' => false];
}

/* ═════════════ 🏠 BDNB : le pack du département (grand pack, lot Y) ═════════════ */
function dop_bdnb_pack_id(string $dep): string
{
    $dep = strtoupper($dep);
    if (!preg_match('/^(\d\d|2A|2B|97\d)$/', $dep)) { return ''; }
    return 'ty-bdnb_d' . strtr($dep, ['0' => 'a', '1' => 'b', '2' => 'c', '3' => 'd', '4' => 'e', '5' => 'f', '6' => 'g', '7' => 'h', '8' => 'i', '9' => 'j', 'A' => 'x', 'B' => 'y']);
}
function dop_dep_of(string $insee): string { return $insee === '' ? '' : (str_starts_with($insee, '97') ? substr($insee, 0, 3) : substr($insee, 0, 2)); }
function dop_bdnb_file(string $dep): ?string
{
    $id = dop_bdnb_pack_id($dep); if ($id === '') { return null; }
    $shipped = APP_ROOT . '/assets/data/' . $id . '.json.gz';
    if (is_file($shipped)) { return $shipped; }
    $root = defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR . '/grands-packs' : '';
    return $root !== '' && is_file($root . '/' . $id . '.json.gz') ? $root . '/' . $id . '.json.gz' : null;
}
/** les codes sous lesquels le fichier range une commune : Paris, Lyon et Marseille par arrondissement ; une commune réunie à une autre, sous le code d'aujourd'hui */
function dop_bdnb_codes(string $insee): array
{
    $cities = ['75056' => [75101, 75120], '69123' => [69381, 69389], '13055' => [13201, 13216]];
    if (isset($cities[$insee])) { return array_map('strval', range(...$cities[$insee])); }
    static $succ = null;
    if ($succ === null) {
        $f = APP_ROOT . '/assets/data/communes-decoupage.json.gz'; $raw = is_file($f) ? @file_get_contents('compress.zlib://' . $f) : false;
        $j = is_string($raw) ? json_decode($raw, true) : null; $succ = is_array($j['succ'] ?? null) ? $j['succ'] : [];
    }
    $out = [$insee]; for ($k = $insee, $n = 0; $n < 4 && isset($succ[$k]); $n++) { $k = (string) $succ[$k]; $out[] = $k; }
    return array_values(array_unique($out));
}
/** les bâtiments des rues demandées (clés de addr_street_key) d'une commune → [clé de rue => [[h, street, year, surface, mur, toit, niveaux, lat, lon], …]] ;
 *  une seule lecture du fichier, une commune à la fois en mémoire (Paris : 165 000 bâtiments) */
function dop_bdnb_streets(string $file, string $insee, array $keys): array
{
    static $memo = [];
    $k = $file . '|' . $insee; $memo[$k] ??= []; $todo = array_flip(array_filter(array_diff($keys, array_keys($memo[$k])), static fn($x) => $x !== ''));
    if ($todo && ($in = @gzopen($file, 'rb'))) {
        foreach ($todo as $s => $_) { $memo[$k][$s] = []; }
        $want = array_flip(dop_bdnb_codes($insee));
        while ($want && ($line = gzgets($in, 64 * 1024 * 1024)) !== false) {
            if (!preg_match('/^\["(\w{5})",/', $line, $m) || !isset($want[$m[1]])) { continue; }
            unset($want[$m[1]]);
            $j = json_decode(rtrim(rtrim($line), ','), true);
            foreach (is_array($j) && is_array($j[1] ?? null) ? $j[1] : [] as $r) { $s = is_array($r) ? (string) ($r[1] ?? '') : ''; if (isset($todo[$s])) { $memo[$k][$s][] = $r; } }
        }
        gzclose($in);
    }
    return $memo[$k];
}
/** la rue d'une adresse, telle que le fichier l'écrit */
function dop_bdnb_street(string $address): string
{
    require_once __DIR__ . '/addr_map.php';
    return addr_street_key(addr_split(preg_replace('/,.*$/u', '', $address) ?? '')[1]);
}
/** une adresse « 12 bis rue du Bourg » dans une commune → le bâtiment (même numéro et même rue ; sinon le plus vieux de la rue, signalé « rue ») */
function dop_bdnb_match(array $rows, string $address): ?array
{
    require_once __DIR__ . '/addr_map.php';
    [$num, $street] = addr_split(preg_replace('/,.*$/u', '', $address) ?? '');
    $sk = addr_street_key($street); $hk = addr_house_key($num);
    if ($sk === '') { return null; }
    $same = array_values(array_filter($rows, static fn($r) => is_array($r) && ($r[1] ?? '') === $sk));
    if (!$same) { return null; }
    if ($hk !== '') {
        foreach ($same as $r) { if (($r[0] ?? '') === $hk) { return dop_bdnb_row($r) + ['exact' => true]; } }
        $n = (int) $hk; foreach ($same as $r) { if ((int) ($r[0] ?? 0) === $n) { return dop_bdnb_row($r) + ['exact' => true]; } }
    }
    $years = array_values(array_filter(array_map(static fn($r) => is_numeric($r[2] ?? null) ? (int) $r[2] : null, $same)));
    sort($years);
    return ['street_only' => true, 'exact' => false, 'buildings' => count($same), 'oldest' => $years[0] ?? null, 'median' => $years ? $years[intdiv(count($years), 2)] : null];
}
function dop_bdnb_row(array $r): array
{
    return ['h' => (string) ($r[0] ?? ''), 'year' => is_numeric($r[2] ?? null) ? (int) $r[2] : null, 'surface' => is_numeric($r[3] ?? null) ? (int) $r[3] : null,
        'mur' => (string) ($r[4] ?? ''), 'toit' => (string) ($r[5] ?? ''), 'niveaux' => is_numeric($r[6] ?? null) ? (int) $r[6] : null,
        'lat' => is_numeric($r[7] ?? null) ? (float) $r[7] : null, 'lon' => is_numeric($r[8] ?? null) ? (float) $r[8] : null];
}
function dop_bdnb_source(): array
{
    return ['label' => 'CSTB — Base de données nationale des bâtiments (BDNB)', 'licence' => 'Licence Ouverte 2.0', 'url' => 'https://www.data.gouv.fr/datasets/base-de-donnees-nationale-des-batiments/'];
}
/** GET dop_bdnb&insee=&address= (lecture seule du pack installé) */
function dop_bdnb(array $q): array
{
    $insee = dop_insee($q['insee'] ?? '');
    $addr = trim(mb_substr(safe_text($q['address'] ?? ''), 0, 200));
    if ($insee === '' || $addr === '') { throw new LcndaBadInput(i18n_t('Il manque la commune ou l’adresse.')); }
    $dep = dop_dep_of($insee); $file = dop_bdnb_file($dep);
    if ($file === null) { return ['ok' => true, 'installed' => false, 'pack' => dop_bdnb_pack_id($dep), 'dep' => $dep]; }
    $sk = dop_bdnb_street($addr);
    return ['ok' => true, 'installed' => true, 'pack' => dop_bdnb_pack_id($dep), 'dep' => $dep, 'match' => dop_bdnb_match(dop_bdnb_streets($file, $insee, [$sk])[$sk] ?? [], $addr), 'source' => dop_bdnb_source()];
}
/** GET dop_house&person_id= : les adresses de ses faits (résidence, recensement, naissance, décès…) et l'âge des maisons */
function dop_house(PDO $pdo, array $q): array
{
    $pid = safe_int($q['person_id'] ?? 0);
    if ($pid <= 0) { throw new LcndaBadInput(i18n_t('Personne introuvable.')); }
    $s = $pdo->prepare('SELECT living_status, is_private FROM persons WHERE id=?'); $s->execute([$pid]); $p = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    if (!$p) { throw new LcndaBadInput(i18n_t('Personne introuvable.')); }
    if (dop_guest() && ((string) $p['living_status'] !== 'deceased' || (int) $p['is_private'] === 1)) { return ['ok' => true, 'rows' => [], 'hidden' => true]; }
    require_once __DIR__ . '/droit_pouvoir.php';
    $st = $pdo->prepare("SELECT e.id, e.year, e.date_text, e.address, e.place_id, t.gedcom_tag, t.label FROM events e JOIN event_types t ON t.id = e.event_type_id
        WHERE TRIM(COALESCE(e.address, '')) != '' AND (e.person_id = ? OR e.family_id IN (SELECT id FROM families WHERE partner1_id = ? OR partner2_id = ?)) ORDER BY e.sort_date, e.year, e.id LIMIT 60");
    $st->execute([$pid, $pid, $pid]);
    $rows = []; $need = []; $ask = []; // $ask : fichier|commune → les rues à y chercher, en une seule lecture
    foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $e) {
        $pl = (int) ($e['place_id'] ?? 0) > 0 ? dp_resolve($pdo, ['id' => (int) $e['place_id']]) : ['insee' => '', 'name' => ''];
        $insee = dop_insee($pl['insee'] ?? '');
        $row = ['event_id' => (int) $e['id'], 'tag' => (string) $e['gedcom_tag'], 'label' => (string) $e['label'], 'year' => $e['year'] !== null ? (int) $e['year'] : null,
            'date' => (string) $e['date_text'], 'address' => mb_substr((string) $e['address'], 0, 200), 'place' => (string) ($pl['name'] ?? ''), 'insee' => $insee, 'match' => null, 'installed' => false];
        if ($insee !== '' && !preg_match('/^\d+$/', trim((string) $e['address'])) ) {
            $dep = dop_dep_of($insee); $file = dop_bdnb_file($dep);
            $row['pack'] = dop_bdnb_pack_id($dep); $row['dep'] = $dep;
            if ($file !== null) { $row['installed'] = true; $ask[$file . '|' . $insee][count($rows)] = dop_bdnb_street((string) $e['address']); }
            elseif ($row['pack'] !== '') { $need[$row['pack']] = $dep; }
        }
        $rows[] = $row;
    }
    foreach ($ask as $where => $streets) {
        [$file, $insee] = explode('|', $where); $found = dop_bdnb_streets($file, $insee, array_values($streets));
        foreach ($streets as $i => $sk) { $rows[$i]['match'] = dop_bdnb_match($found[$sk] ?? [], $rows[$i]['address']); }
    }
    return ['ok' => true, 'rows' => $rows, 'need' => $need, 'source' => dop_bdnb_source()];
}

/* ═════════════ 🧑‍🏭 les métiers écrits dans la base ═════════════ */
function dop_occupations(PDO $pdo): array
{
    $hide = dop_guest() ? " AND p.living_status = 'deceased' AND p.is_private = 0" : '';
    $rows = $pdo->query("SELECT TRIM(COALESCE(NULLIF(e.title, ''), e.description)) AS t, COUNT(DISTINCT e.person_id) AS n FROM events e JOIN event_types et ON et.id = e.event_type_id
        JOIN persons p ON p.id = e.person_id WHERE et.gedcom_tag = 'OCCU'{$hide} GROUP BY t HAVING t != '' ORDER BY n DESC, t LIMIT 2000")->fetchAll(PDO::FETCH_ASSOC);
    return ['ok' => true, 'rows' => array_map(static fn($r) => ['t' => mb_substr((string) $r['t'], 0, 120), 'n' => (int) $r['n']], $rows)];
}

/* ═════════════ à propos ═════════════ */
function dop_about(): array
{
    $bdnb = [];
    $root = defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR . '/grands-packs' : '';
    foreach (array_merge($root !== '' ? (glob($root . '/ty-bdnb_d*.json.gz') ?: []) : [], glob(APP_ROOT . '/assets/data/ty-bdnb_d*.json.gz') ?: []) as $f) {
        if (preg_match('/^(ty-bdnb_d[a-jxy]{2,3})\.json\.gz$/', basename($f), $m)) { $bdnb[$m[1]] = (int) filesize($f); }
    }
    return ['ok' => true, 'guest' => dop_guest(), 'cache' => dop_cache_info(), 'bdnb' => (object) $bdnb, 'hosts' => DOP_HOSTS];
}

/* ═════════════ les routes (api.php) ═════════════ */
function dop_api_get(PDO $pdo, string $action, array $q): array
{
    return match ($action) {
        'dop_about' => dop_about(),
        'dop_cache' => dop_cache_peek($q),
        'dop_house' => dop_house($pdo, $q),
        'dop_bdnb' => dop_bdnb($q),
        'dop_occupations' => dop_occupations($pdo),
        'dop_audio_file' => dop_audio_file($q),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
function dop_api_post(PDO $pdo, string $action, array $d): array
{
    if (dop_guest()) { throw new LcndaBadInput(i18n_t('Mode consultation : rien ne se télécharge.')); }
    return match ($action) {
        'dop_wd_names' => dop_wd_names($d),
        'dop_audio' => dop_audio($d),
        'dop_book_fetch' => dop_book_fetch($pdo, $d),
        'dop_book_undo' => dop_book_undo($pdo, $d),
        'dop_cache_clear' => dop_cache_clear(),
        'dop_cache_restore' => dop_cache_restore($d),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
