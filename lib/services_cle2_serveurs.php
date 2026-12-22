<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé, série 2 — TON serveur (adresse tapée par toi). Règles : lib/services_cle2.php.
 *
 *  📄 Paperless-ngx  POST sc2_paperless_send {media_id} → {task} · POST sc2_paperless_fetch {media_id, task} → le texte lu (OCR)
 *                    et les étiquettes rangés avec le média (transcription vide seulement complétée ; sinon ajoutés à la suite),
 *                    ↶ sc2_paperless_undo {media_id, before}.
 *  🖼 Immich         GET sc2_immich_albums · GET sc2_immich_album {album} · GET sc2_immich_thumb {asset} (image) ·
 *                    POST sc2_immich_take {asset, person_id}. On ne lit JAMAIS /people, /faces ni les champs « people » / « faces ».
 *  ✍️ LanguageTool   POST sc2_lt_check {text, lang, person_ids} → {matches}. Hors de ton serveur : refusé pour une personne vivante.
 *  🎙 Transcription  POST sc2_transcribe (multipart « file » ou {media_id}) → {lines}. Compatible OpenAI (/v1/audio/transcriptions,
 *                    Speaches) ou whisper.cpp (/inference).
 *  🚗 ORS            POST sc2_ors_trips {from: [{label, place | lat, lon}], to: {place | lat, lon}} → durées, distances, groupes de
 *                    covoiturage, étapes. Seules des positions partent ; les lieux tapés sont trouvés SUR l'ordinateur.
 *  🧪 POST sc2_test {id} : un petit appel pour vérifier l'adresse et la clé.
 */

/** l'adresse de base, la clé et la case « mon réseau » d'un service à TON serveur */
function sc2_own(PDO $pdo, string $id): array
{
    $r = sc2_need($pdo, $id);
    return ['base' => (string) $r['conf']['base_url'], 'lan' => (bool) $r['conf']['lan_ok'], 'key' => (string) ($r['key'] ?? ''), 'opts' => (array) $r['conf']['opts']];
}
function sc2_own_http(array $s, string $path, array $o = []): array
{
    return sc2_http($o + ['url' => $s['base'] . $path, 'own' => true, 'lan_ok' => $s['lan'], 'secret' => $s['key']]);
}
/** vivant permis ? (ton serveur, case cochée pour ce service) */
function sc2_living_ok(array $s): bool { return !empty($s['opts']['allow_living']); }

/* ═════════════════════ 📄 Paperless-ngx ═════════════════════ */

function sc2_paperless_send(PDO $pdo, array $d): array
{
    $s = sc2_own($pdo, 'paperless');
    $m = sc2_media_row($pdo, safe_int($d['media_id'] ?? 0));
    sc2_privacy_check($pdo, sc2_media_people($pdo, (int) $m['id']), '', sc2_living_ok($s));
    if (filesize($m['path']) > 60 * 1024 * 1024) { throw new LcndaBadInput(i18n_t('Fichier trop gros pour être envoyé (plus de 60 Mo).')); }
    $title = mb_substr(trim((string) ($m['title'] ?: pathinfo((string) $m['filename'], PATHINFO_FILENAME))), 0, 120);
    $r = sc2_own_http($s, '/api/documents/post_document/', ['method' => 'POST', 'timeout' => 120, 'headers' => ['Authorization: Token ' . $s['key'], 'Accept: application/json'],
        'body' => ['document' => new CURLFile($m['path'], (string) (mime_content_type($m['path']) ?: 'application/octet-stream'), basename((string) $m['filename'])), 'title' => $title]]);
    if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(sc2_http_error($r['code'])); }
    $task = trim((string) json_decode($r['body'], true) ?: trim($r['body'], "\" \n"));
    if (!preg_match('/^[0-9a-f-]{36}$/', $task)) { throw new RuntimeException(i18n_t('Réponse illisible du service.')); }
    return ['task' => $task, 'title' => $title];
}

/** le résultat : le document fini (OCR) → rangé avec le média ; « pas encore » si Paperless travaille encore */
function sc2_paperless_fetch(PDO $pdo, array $d): array
{
    $s = sc2_own($pdo, 'paperless');
    $mid = safe_int($d['media_id'] ?? 0); $task = (string) ($d['task'] ?? ''); $doc = safe_int($d['document'] ?? 0);
    $h = ['Authorization: Token ' . $s['key'], 'Accept: application/json'];
    if (!$doc) {
        if (!preg_match('/^[0-9a-f-]{36}$/', $task)) { throw new LcndaBadInput(i18n_t('Tâche illisible.')); }
        $t = sc2_json(sc2_own_http($s, '/api/tasks/?' . http_build_query(['task_id' => $task]), ['headers' => $h]));
        $t = $t[0] ?? ($t['results'][0] ?? null);
        if (!is_array($t)) { return ['pending' => true]; }
        $status = strtoupper((string) ($t['status'] ?? ''));
        if ($status === 'FAILURE') { throw new RuntimeException(i18n_t('Paperless n’a pas pu lire ce document : {e}', ['e' => sc2_txt($t['result'] ?? '', 200)])); }
        $doc = (int) ($t['related_document'] ?? 0);
        if ($status !== 'SUCCESS' || !$doc) { return ['pending' => true]; }
    }
    $j = sc2_json(sc2_own_http($s, '/api/documents/' . $doc . '/', ['headers' => $h, 'max' => 8 * 1024 * 1024]));
    $text = mb_substr(trim((string) preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', '', (string) ($j['content'] ?? ''))), 0, 200000);
    $tags = [];
    $tagIds = array_values(array_filter(array_map('intval', is_array($j['tags'] ?? null) ? $j['tags'] : [])));
    if ($tagIds) {
        $tj = sc2_json(sc2_own_http($s, '/api/tags/?' . http_build_query(['id__in' => implode(',', array_slice($tagIds, 0, 50)), 'page_size' => 50]), ['headers' => $h]));
        foreach (is_array($tj['results'] ?? null) ? $tj['results'] : [] as $t) { if (is_array($t) && ($n = sc2_txt($t['name'] ?? '', 60)) !== '') { $tags[] = $n; } }
    }
    $m = sc2_media_row($pdo, $mid);
    $before = ['transcription' => (string) $m['transcription'], 'description' => (string) $m['description']];
    $mark = i18n_t('📄 Texte lu par Paperless-ngx (OCR, à relire)');
    $newT = trim((string) $m['transcription']) === '' ? $text : rtrim((string) $m['transcription']) . "\n\n— " . $mark . " —\n" . $text;
    $newD = $tags ? rtrim((string) $m['description']) . ((string) $m['description'] !== '' ? "\n" : '') . i18n_t('Étiquettes Paperless : {t}', ['t' => implode(', ', $tags)]) : (string) $m['description'];
    if ($text !== '' || $tags) { $pdo->prepare('UPDATE media SET transcription=?, description=? WHERE id=?')->execute([$newT, mb_substr($newD, 0, 4000), $mid]); }
    return ['pending' => false, 'document' => $doc, 'chars' => mb_strlen($text), 'tags' => $tags, 'before' => $before, 'source' => 'Paperless-ngx'];
}

function sc2_paperless_undo(PDO $pdo, array $d): array
{
    sc2_no_ro();
    $mid = safe_int($d['media_id'] ?? 0); $b = is_array($d['before'] ?? null) ? $d['before'] : null;
    if (!$mid || !$b) { throw new LcndaBadInput(i18n_t('Rien à annuler.')); }
    sc2_media_row($pdo, $mid);
    $pdo->prepare('UPDATE media SET transcription=?, description=? WHERE id=?')->execute([mb_substr((string) ($b['transcription'] ?? ''), 0, 200000), mb_substr((string) ($b['description'] ?? ''), 0, 4000), $mid]);
    return ['ok' => true];
}

/* ═════════════════════ 🖼 Immich (lecture seule, sans visages) ═════════════════════ */

function sc2_immich_h(array $s): array { return ['x-api-key: ' . $s['key'], 'Accept: application/json']; }

function sc2_immich_albums(PDO $pdo): array
{
    $s = sc2_own($pdo, 'immich');
    $j = sc2_json(sc2_own_http($s, '/api/albums', ['headers' => sc2_immich_h($s)]));
    $out = [];
    foreach (array_slice($j, 0, 300) as $a) {
        if (!is_array($a) || !preg_match('/^[0-9a-f-]{36}$/', (string) ($a['id'] ?? ''))) { continue; }
        $out[] = ['id' => (string) $a['id'], 'name' => sc2_txt($a['albumName'] ?? '', 120), 'count' => (int) ($a['assetCount'] ?? 0)];
    }
    return ['albums' => $out, 'source' => 'Immich'];
}

function sc2_immich_album(PDO $pdo, array $g): array
{
    $s = sc2_own($pdo, 'immich');
    $aid = (string) ($g['album'] ?? '');
    if (!preg_match('/^[0-9a-f-]{36}$/', $aid)) { throw new LcndaBadInput(i18n_t('Album illisible.')); }
    $j = sc2_json(sc2_own_http($s, '/api/albums/' . $aid . '?withoutAssets=false', ['headers' => sc2_immich_h($s), 'max' => 12 * 1024 * 1024, 'timeout' => 40]));
    $out = [];
    foreach (array_slice(is_array($j['assets'] ?? null) ? $j['assets'] : [], 0, 400) as $x) {
        if (!is_array($x) || ($x['type'] ?? 'IMAGE') !== 'IMAGE' || !preg_match('/^[0-9a-f-]{36}$/', (string) ($x['id'] ?? ''))) { continue; }
        // seulement le nom du fichier et sa date : jamais « people », « faces » ni rien de la reconnaissance des visages
        $out[] = ['id' => (string) $x['id'], 'name' => sc2_txt($x['originalFileName'] ?? '', 120), 'date' => sc2_txt(substr((string) ($x['fileCreatedAt'] ?? $x['localDateTime'] ?? ''), 0, 10), 10)];
    }
    return ['album' => sc2_txt($j['albumName'] ?? '', 120), 'assets' => $out, 'source' => 'Immich'];
}

/** GET : la vignette d'une photo (par l'app : la page ne joint jamais ton serveur elle-même) ; rien n'est gardé */
function sc2_immich_thumb(PDO $pdo, array $g): never
{
    try {
        $s = sc2_own($pdo, 'immich');
        $aid = (string) ($g['asset'] ?? '');
        if (!preg_match('/^[0-9a-f-]{36}$/', $aid)) { throw new LcndaBadInput('asset'); }
        $r = sc2_own_http($s, '/api/assets/' . $aid . '/thumbnail?size=thumbnail', ['headers' => ['x-api-key: ' . $s['key']], 'max' => 3 * 1024 * 1024]);
        $ext = $r['code'] === 200 ? sc2_image_ext($r['body']) : '';
        if ($ext === '') { http_response_code(404); exit; }
        header('Content-Type: image/' . ($ext === 'jpg' ? 'jpeg' : $ext)); header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=600');
        echo $r['body']; exit;
    } catch (Throwable $_) { http_response_code(404); exit; }
}

function sc2_immich_take(PDO $pdo, array $d): array
{
    $s = sc2_own($pdo, 'immich');
    $aid = (string) ($d['asset'] ?? '');
    if (!preg_match('/^[0-9a-f-]{36}$/', $aid)) { throw new LcndaBadInput(i18n_t('Photo illisible.')); }
    $info = sc2_json(sc2_own_http($s, '/api/assets/' . $aid, ['headers' => sc2_immich_h($s), 'max' => 2 * 1024 * 1024]));
    $r = sc2_own_http($s, '/api/assets/' . $aid . '/original', ['headers' => ['x-api-key: ' . $s['key']], 'max' => 40 * 1024 * 1024, 'timeout' => 120]);
    if ($r['code'] !== 200) { throw new RuntimeException(sc2_http_error($r['code'])); }
    if (sc2_image_ext($r['body']) === '') { // HEIC, RAW… : la version « aperçu » en JPEG
        $r = sc2_own_http($s, '/api/assets/' . $aid . '/thumbnail?size=preview', ['headers' => ['x-api-key: ' . $s['key']], 'max' => 15 * 1024 * 1024, 'timeout' => 60]);
    }
    $name = sc2_txt($info['originalFileName'] ?? '', 120);
    return sc2_store_image($pdo, $r['body'], ['title' => (string) preg_replace('/\.[A-Za-z0-9]{2,5}$/', '', $name) ?: 'Photo', 'source' => i18n_t('Mes albums Immich'), 'licence' => i18n_t('Ma photo'),
        'creator' => '', 'url' => '', 'date' => sc2_txt(substr((string) ($info['fileCreatedAt'] ?? ''), 0, 10), 10), 'ref' => 'sc2:immich:' . $aid], safe_int($d['person_id'] ?? 0));
}

/* ═════════════════════ ✍️ LanguageTool ═════════════════════ */

function sc2_lt_check(PDO $pdo, array $d): array
{
    $r = sc2_need($pdo, 'languagetool');
    $premium = !empty($r['conf']['opts']['premium']);
    $text = (string) ($d['text'] ?? '');
    $text = (string) preg_replace('/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/u', '', $text);
    if (trim($text) === '') { throw new LcndaBadInput(i18n_t('Rien à relire.')); }
    if (mb_strlen($text) > 20000) { throw new LcndaBadInput(i18n_t('Texte trop long : relis-le en plusieurs morceaux (20 000 signes au plus).')); }
    $ids = array_slice(array_map('intval', is_array($d['person_ids'] ?? null) ? $d['person_ids'] : []), 0, 50);
    // ton serveur : un texte sur une personne vivante passe (jamais une confidentielle) ; le service payant : refusé
    sc2_privacy_check($pdo, $ids, $text, !$premium);
    $lang = preg_match('/^[a-z]{2,3}(-[A-Z]{2})?$|^auto$/', (string) ($d['lang'] ?? '')) ? (string) $d['lang'] : 'fr';
    $form = ['text' => $text, 'language' => $lang];
    if ($premium) {
        $key = (string) $r['key']; $i = strrpos($key, ':');
        if ($i === false) { throw new LcndaBadInput(i18n_t('Clé LanguageTool : écris courriel:clé.')); }
        $form['username'] = substr($key, 0, $i); $form['apiKey'] = substr($key, $i + 1);
        $res = sc2_http(['url' => sc2_official('https://api.languagetoolplus.com/v2/check'), 'hosts' => ['api.languagetoolplus.com'], 'method' => 'POST', 'body' => http_build_query($form), 'secret' => $form['apiKey'],
            'headers' => ['Content-Type: application/x-www-form-urlencoded', 'Accept: application/json'], 'timeout' => 40]);
    } else {
        $s = ['base' => (string) $r['conf']['base_url'], 'lan' => (bool) $r['conf']['lan_ok'], 'key' => (string) ($r['key'] ?? ''), 'opts' => (array) $r['conf']['opts']];
        $h = ['Content-Type: application/x-www-form-urlencoded', 'Accept: application/json']; if ($s['key'] !== '') { $h[] = 'Authorization: Bearer ' . $s['key']; }
        $res = sc2_own_http($s, '/v2/check', ['method' => 'POST', 'body' => http_build_query($form), 'headers' => $h, 'timeout' => 40]);
    }
    $j = sc2_json($res);
    $out = [];
    foreach (array_slice(is_array($j['matches'] ?? null) ? $j['matches'] : [], 0, 300) as $m) {
        if (!is_array($m)) { continue; }
        $out[] = ['offset' => max(0, (int) ($m['offset'] ?? 0)), 'length' => max(0, min(500, (int) ($m['length'] ?? 0))), 'message' => sc2_txt($m['message'] ?? '', 300), 'short' => sc2_txt($m['shortMessage'] ?? '', 80),
            'replacements' => array_values(array_filter(array_map(static fn($x) => is_array($x) ? sc2_txt($x['value'] ?? '', 80) : '', array_slice(is_array($m['replacements'] ?? null) ? $m['replacements'] : [], 0, 5)))),
            'rule' => sc2_txt($m['rule']['id'] ?? '', 80), 'category' => sc2_txt($m['rule']['category']['name'] ?? '', 80)];
    }
    return ['matches' => $out, 'language' => sc2_txt($j['language']['name'] ?? '', 40), 'source' => $premium ? 'LanguageTool (service en ligne)' : 'LanguageTool (ton serveur)'];
}

/* ═════════════════════ 🎙 Transcription sur ton serveur ═════════════════════ */

function sc2_transcribe(PDO $pdo, array $d, ?array $file): array
{
    $s = sc2_own($pdo, 'transcription');
    $mid = safe_int($d['media_id'] ?? 0);
    if ($mid) {
        $m = sc2_media_row($pdo, $mid);
        sc2_privacy_check($pdo, sc2_media_people($pdo, $mid), '', sc2_living_ok($s));
        $path = $m['path']; $name = basename((string) $m['filename']);
    } else {
        if (!$file || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) { throw new LcndaBadInput(i18n_t('Fichier non reçu.')); }
        $path = (string) $file['tmp_name']; $name = preg_replace('/[^A-Za-z0-9._-]+/', '_', (string) ($file['name'] ?? 'son')) ?: 'son';
    }
    if (!preg_match('/\.(mp3|wav|ogg|opus|m4a|flac|webm|mp4|mov|aac)$/i', $name)) { throw new LcndaBadInput(i18n_t('Il faut un son ou une vidéo.')); }
    if (filesize($path) > 500 * 1024 * 1024) { throw new LcndaBadInput(i18n_t('Fichier trop gros pour être envoyé (plus de 500 Mo).')); }
    $lang = preg_match('/^[a-z]{2,3}$/', (string) ($d['lang'] ?? '')) ? (string) $d['lang'] : '';
    $h = ['Accept: application/json']; if ($s['key'] !== '') { $h[] = 'Authorization: Bearer ' . $s['key']; }
    $cf = new CURLFile($path, (string) (mime_content_type($path) ?: 'application/octet-stream'), $name);
    if (($s['opts']['kind'] ?? 'openai') === 'whispercpp') {
        $res = sc2_own_http($s, '/inference', ['method' => 'POST', 'timeout' => 900, 'headers' => $h, 'body' => ['file' => $cf, 'response_format' => 'verbose_json', 'language' => $lang ?: 'auto']]);
    } else {
        $body = ['file' => $cf, 'response_format' => 'verbose_json', 'model' => (string) ($s['opts']['model'] ?? '') ?: 'Systran/faster-whisper-small'];
        if ($lang !== '') { $body['language'] = $lang; }
        $res = sc2_own_http($s, '/v1/audio/transcriptions', ['method' => 'POST', 'timeout' => 900, 'headers' => $h, 'body' => $body]);
    }
    $j = sc2_json($res);
    $lines = [];
    foreach (array_slice(is_array($j['segments'] ?? null) ? $j['segments'] : [], 0, 5000) as $sg) {
        if (!is_array($sg)) { continue; }
        $t = sc2_txt($sg['text'] ?? '', 2000); if ($t === '') { continue; }
        $lines[] = ['t' => round((float) ($sg['start'] ?? 0), 2), 'end' => round((float) ($sg['end'] ?? 0), 2), 'text' => $t];
    }
    if (!$lines && trim((string) ($j['text'] ?? '')) !== '') { $lines[] = ['t' => 0, 'end' => 0, 'text' => sc2_txt($j['text'], 100000)]; }
    return ['lines' => $lines, 'source' => i18n_t('Transcrit par ton serveur')];
}

/* ═════════════════════ 🚗 OpenRouteService (ton serveur) ═════════════════════ */

/** un point : « lat, lon » tapés, ou un lieu tapé trouvé SUR l'ordinateur (lieux de la base, villes du monde livrées avec l'app) */
function sc2_point(PDO $pdo, array $p): array
{
    if (isset($p['lat'], $p['lon']) && is_numeric($p['lat']) && is_numeric($p['lon'])) {
        $lat = (float) $p['lat']; $lon = (float) $p['lon'];
        if ($lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) { throw new LcndaBadInput(i18n_t('Position impossible.')); }
        return ['lat' => round($lat, 5), 'lon' => round($lon, 5), 'label' => mb_substr(safe_text($p['label'] ?? ''), 0, 80)];
    }
    $txt = trim(safe_text($p['place'] ?? ''));
    if (preg_match('/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/', $txt, $m)) { return sc2_point($pdo, ['lat' => $m[1], 'lon' => $m[2], 'label' => $p['label'] ?? $txt]); }
    if ($txt === '') { throw new LcndaBadInput(i18n_t('Il manque un point de départ.')); }
    if (!function_exists('heritage_geocode')) { require_once __DIR__ . '/heritage.php'; }
    $g = heritage_geocode($pdo, $txt);
    if (!$g) { throw new LcndaBadInput(i18n_t('Lieu inconnu sur cet ordinateur : « {p} ». Écris une ville voisine, ou « latitude, longitude ».', ['p' => mb_substr($txt, 0, 60)])); }
    return ['lat' => round((float) $g['lat'], 5), 'lon' => round((float) $g['lon'], 5), 'label' => mb_substr(safe_text($p['label'] ?? '') ?: (string) $g['label'], 0, 80)];
}

function sc2_ors_trips(PDO $pdo, array $d): array
{
    $s = sc2_own($pdo, 'ors');
    $from = array_slice(is_array($d['from'] ?? null) ? $d['from'] : [], 0, 49);
    if (!$from) { throw new LcndaBadInput(i18n_t('Ajoute au moins un foyer avec sa ville de départ.')); }
    $dest = sc2_point($pdo, is_array($d['to'] ?? null) ? $d['to'] : []);
    $pts = []; foreach ($from as $f) { $pts[] = sc2_point($pdo, is_array($f) ? $f : []); }
    $profile = (string) ($s['opts']['profile'] ?? 'driving-car');
    $h = ['Content-Type: application/json', 'Accept: application/json']; if ($s['key'] !== '') { $h[] = 'Authorization: ' . $s['key']; }
    $locs = array_map(static fn($p) => [$p['lon'], $p['lat']], array_merge($pts, [$dest])); // SEULEMENT des positions
    $n = count($pts);
    $j = sc2_json(sc2_own_http($s, '/v2/matrix/' . $profile, ['method' => 'POST', 'headers' => $h, 'timeout' => 60,
        'body' => json_encode(['locations' => $locs, 'metrics' => ['duration', 'distance'], 'units' => 'km'])]));
    $dur = $j['durations'] ?? []; $dist = $j['distances'] ?? [];
    $rows = [];
    for ($i = 0; $i < $n; $i++) {
        $rows[] = ['label' => $pts[$i]['label'], 'lat' => $pts[$i]['lat'], 'lon' => $pts[$i]['lon'], 'min' => isset($dur[$i][$n]) ? (int) round((float) $dur[$i][$n] / 60) : null, 'km' => isset($dist[$i][$n]) ? round((float) $dist[$i][$n], 1) : null];
    }
    // 🚙 covoiturages : un foyer peut passer prendre un autre si le détour ajoute au plus 20 minutes
    $groups = []; $taken = [];
    $order = array_keys($rows); usort($order, static fn($a, $b) => ($rows[$b]['min'] ?? 0) <=> ($rows[$a]['min'] ?? 0));
    foreach ($order as $i) {
        if (isset($taken[$i]) || $rows[$i]['min'] === null) { continue; }
        $g = [$i]; $taken[$i] = true;
        foreach ($order as $k) {
            if (isset($taken[$k]) || $rows[$k]['min'] === null || !isset($dur[$i][$k])) { continue; }
            $detour = ((float) $dur[$i][$k] / 60) + (float) $rows[$k]['min'] - (float) $rows[$i]['min'];
            if ($detour <= 20 && count($g) < 4) { $g[] = $k; $taken[$k] = true; }
        }
        if (count($g) > 1) { $groups[] = ['driver' => $i, 'with' => array_slice($g, 1)]; }
    }
    // 🗺 le plan d'accès : les étapes depuis le premier foyer (ou celui choisi)
    $steps = [];
    $si = max(0, min($n - 1, safe_int($d['plan_from'] ?? 0)));
    try {
        $dj = sc2_json(sc2_own_http($s, '/v2/directions/' . $profile, ['method' => 'POST', 'headers' => $h, 'timeout' => 60,
            'body' => json_encode(['coordinates' => [[$pts[$si]['lon'], $pts[$si]['lat']], [$dest['lon'], $dest['lat']]], 'language' => 'fr', 'instructions' => true, 'geometry' => false])]));
        foreach (array_slice($dj['routes'][0]['segments'][0]['steps'] ?? [], 0, 80) as $st) {
            if (is_array($st)) { $steps[] = ['text' => sc2_txt($st['instruction'] ?? '', 200), 'km' => round((float) ($st['distance'] ?? 0) / 1000, 1), 'min' => (int) round((float) ($st['duration'] ?? 0) / 60)]; }
        }
    } catch (Throwable $_) { /* les temps de route suffisent ; pas d'étapes */ }
    return ['rows' => $rows, 'dest' => $dest, 'groups' => $groups, 'steps' => $steps, 'plan_from' => $si, 'profile' => $profile,
        'attribution' => i18n_t('Itinéraires : openrouteservice (ton serveur) · © les contributeurs d’OpenStreetMap (ODbL)')];
}

/* ═════════════════════ 🧪 Tester ═════════════════════ */

function sc2_test(PDO $pdo, array $d): array
{
    $id = (string) ($d['id'] ?? '');
    $svc = sc2_svc($id);
    $ok = static fn(string $msg) => ['ok' => true, 'message' => $msg];
    switch ($id) {
        case 'paperless': $s = sc2_own($pdo, $id); sc2_json(sc2_own_http($s, '/api/tags/?page_size=1', ['headers' => ['Authorization: Token ' . $s['key'], 'Accept: application/json']])); return $ok(i18n_t('✓ Paperless répond et accepte le jeton.'));
        case 'immich': $a = sc2_immich_albums($pdo); return $ok(i18n_t('✓ Immich répond : {n} albums.', ['n' => (string) count($a['albums'])]));
        case 'languagetool': $r = sc2_lt_check($pdo, ['text' => 'Ceci est un essaie.', 'lang' => 'fr']); return $ok(i18n_t('✓ LanguageTool répond ({n} remarque).', ['n' => (string) count($r['matches'])]));
        case 'transcription': $s = sc2_own($pdo, $id); $h = $s['key'] !== '' ? ['Authorization: Bearer ' . $s['key']] : [];
            $r = sc2_own_http($s, ($s['opts']['kind'] ?? 'openai') === 'whispercpp' ? '/' : '/v1/models', ['headers' => $h]);
            if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(sc2_http_error($r['code'])); } return $ok(i18n_t('✓ Le serveur de transcription répond.'));
        case 'ors': $s = sc2_own($pdo, $id); $r = sc2_own_http($s, '/v2/health', ['headers' => $s['key'] !== '' ? ['Authorization: ' . $s['key']] : []]);
            if ($r['code'] < 200 || $r['code'] >= 300) { throw new RuntimeException(sc2_http_error($r['code'])); } return $ok(i18n_t('✓ Ton serveur OpenRouteService répond.'));
        case 'noaa': sc2_need($pdo, $id); return $ok(i18n_t('✓ Allumé. Il répondra au premier jour demandé.'));
        default:
            if (!in_array($id, SC2_SEARCH_IDS, true)) { throw new LcndaBadInput(i18n_t('Ce service n’existe ici que sous forme de lien.')); }
            $r = sc2_search($pdo, ['id' => $id, 'q' => 'garden']);
            return $ok(i18n_t('✓ {s} répond ({n} résultats).', ['s' => $svc['name'], 'n' => (string) $r['found']]));
    }
}
