<?php
declare(strict_types=1);

/**
 * 🔑 Services avec ma clé, série 2 — les fonds en ligne (recherche) et la météo NOAA. Règles : lib/services_cle2.php.
 *
 *  GET sc2_search {id, q, page} : 🇺🇸 DPLA · 🏺 Smithsonian · 🖼 Openverse · 🌿 BHL · 🇳🇿 DigitalNZ · 🇩🇪 DDB · 🇳🇱 Rijksmuseum
 *      → {rows: [{title, date, creator, thumb, url, licence, licence_url, source, keep, item}], found, attribution}
 *      Rien n'est gardé (aucune table, aucun cache) ; les mots cherchés ne doivent nommer aucune personne vivante ou confidentielle.
 *      Ce qu'on peut garder dans les médias (« keep ») : Smithsonian marqué CC0, Openverse sous une licence qui permet tout usage.
 *      Les autres : la notice et le lien ↗ seulement (droits variables document par document).
 *  POST sc2_keep {id, item, person_id} : la notice est RELUE ici (on ne croit pas la page), puis l'image est gardée avec sa source.
 *  GET sc2_noaa_event {id} : 🌦 le temps d'un événement, depuis la station NOAA la plus proche (Access Data Service v1, sans jeton).
 */

const SC2_SEARCH_IDS = ['dpla', 'smithsonian', 'openverse', 'bhl', 'digitalnz', 'ddb', 'rijks'];
/** les licences Openverse qui permettent tout usage (les « nc » et « nd » sont écartées) */
const SC2_OV_LICENCES = ['cc0', 'pdm', 'by', 'by-sa'];

function sc2_query(PDO $pdo, array $g): array
{
    $id = (string) ($g['id'] ?? '');
    if (!in_array($id, SC2_SEARCH_IDS, true)) { throw new LcndaBadInput(i18n_t('Service inconnu.')); }
    $ready = sc2_need($pdo, $id);
    $q = trim((string) preg_replace('/\s+/u', ' ', (string) preg_replace('/[\x00-\x1f\x7f<>"`]+/u', ' ', (string) ($g['q'] ?? ''))));
    $q = mb_substr($q, 0, 120);
    if (mb_strlen($q) < 2) { throw new LcndaBadInput(i18n_t('Écris au moins deux lettres.')); }
    sc2_privacy_check($pdo, [], $q, false); // un nom de personne vivante ou confidentielle ne part pas
    $page = max(1, min(20, safe_int($g['page'] ?? 1) ?: 1));
    return [$id, $q, $page, $ready];
}

/** GET sc2_search */
function sc2_search(PDO $pdo, array $g): array
{
    [$id, $q, $page, $ready] = sc2_query($pdo, $g);
    sc2_throttle($id);
    $key = (string) ($ready['key'] ?? '');
    $svc = sc2_svc($id);
    $rows = []; $found = 0;
    switch ($id) {
        case 'dpla':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://api.dp.la/v2/items?' . http_build_query(['q' => $q, 'page_size' => 20, 'page' => $page, 'api_key' => $key])), 'hosts' => $svc['hosts'], 'secret' => $key]));
            $found = (int) ($j['count'] ?? 0);
            foreach (array_slice(is_array($j['docs'] ?? null) ? $j['docs'] : [], 0, 20) as $d) {
                if (!is_array($d)) { continue; }
                $sr = is_array($d['sourceResource'] ?? null) ? $d['sourceResource'] : [];
                $rights = sc2_txt($d['rights'] ?? $sr['rights'] ?? '', 200);
                $rows[] = ['title' => sc2_txt($sr['title'] ?? ''), 'date' => sc2_txt($sr['date']['displayDate'] ?? ($sr['date'][0]['displayDate'] ?? ''), 60), 'creator' => sc2_txt($sr['creator'] ?? '', 120),
                    'thumb' => '', 'url' => sc2_url($d['isShownAt'] ?? ''), 'licence' => $rights !== '' ? $rights : i18n_t('Droits : voir le document'), 'licence_url' => sc2_url($d['rights'] ?? ''),
                    'source' => 'DPLA — ' . sc2_txt($d['dataProvider']['name'] ?? $d['dataProvider'] ?? '', 120), 'keep' => false, 'item' => ''];
            }
            break;
        case 'smithsonian':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://api.si.edu/openaccess/api/v1.0/search?' . http_build_query(['q' => $q . ' AND online_media_type:Images', 'rows' => 20, 'start' => ($page - 1) * 20, 'api_key' => $key])), 'hosts' => $svc['hosts'], 'secret' => $key]));
            $found = (int) ($j['response']['rowCount'] ?? 0);
            foreach (array_slice(is_array($j['response']['rows'] ?? null) ? $j['response']['rows'] : [], 0, 20) as $r) { if (is_array($r) && ($x = sc2_si_row($r))) { $rows[] = $x; } }
            break;
        case 'openverse':
            $h = ['Accept: application/json']; if ($key !== '') { $h[] = 'Authorization: Bearer ' . sc2_openverse_token($key); }
            $j = sc2_json(sc2_http(['url' => sc2_official('https://api.openverse.org/v1/images/?' . http_build_query(['q' => $q, 'license_type' => 'commercial,modification', 'page_size' => 20, 'page' => $page])), 'hosts' => $svc['hosts'], 'headers' => $h, 'secret' => $key]));
            $found = (int) ($j['result_count'] ?? 0);
            foreach (array_slice(is_array($j['results'] ?? null) ? $j['results'] : [], 0, 20) as $r) { if (is_array($r) && ($x = sc2_ov_row($r))) { $rows[] = $x; } }
            break;
        case 'bhl':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://www.biodiversitylibrary.org/api3?' . http_build_query(['op' => 'PublicationSearch', 'searchterm' => $q, 'searchtype' => 'C', 'page' => $page, 'apikey' => $key, 'format' => 'json'])), 'hosts' => $svc['hosts'], 'secret' => $key, 'timeout' => 30]));
            if (strtolower((string) ($j['Status'] ?? 'ok')) !== 'ok') { throw new RuntimeException(sc2_txt($j['ErrorMessage'] ?? i18n_t('Réponse inattendue du service.'))); }
            $list = is_array($j['Result'] ?? null) ? $j['Result'] : [];
            $found = count($list);
            foreach (array_slice($list, 0, 20) as $r) {
                if (!is_array($r)) { continue; }
                $authors = array_map(static fn($a) => is_array($a) ? (string) ($a['Name'] ?? '') : '', is_array($r['Authors'] ?? null) ? $r['Authors'] : []);
                $rows[] = ['title' => sc2_txt($r['Title'] ?? $r['FullTitle'] ?? ''), 'date' => sc2_txt($r['PublicationDate'] ?? $r['Date'] ?? '', 40), 'creator' => sc2_txt(implode(', ', array_filter($authors)), 160),
                    'thumb' => '', 'url' => sc2_url($r['PartUrl'] ?? $r['ItemUrl'] ?? $r['TitleUrl'] ?? ''), 'licence' => i18n_t('Notice CC0 ; droits de l’ouvrage : voir l’ouvrage'), 'licence_url' => 'https://about.biodiversitylibrary.org/?p=2894',
                    'source' => 'Biodiversity Heritage Library', 'keep' => false, 'item' => ''];
            }
            break;
        case 'digitalnz':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://api.digitalnz.org/v3/records.json?' . http_build_query(['text' => $q, 'per_page' => 20, 'page' => $page, 'fields' => 'id,title,display_date,landing_url,thumbnail_url,content_partner,rights_url,usage,is_commercial_use,creator'])), 'hosts' => $svc['hosts'], 'headers' => ['Accept: application/json']]));
            $s = is_array($j['search'] ?? null) ? $j['search'] : [];
            $found = (int) ($s['result_count'] ?? 0);
            foreach (array_slice(is_array($s['results'] ?? null) ? $s['results'] : [], 0, 20) as $r) {
                if (!is_array($r) || ($r['is_commercial_use'] ?? false) !== true) { continue; } // seulement ce qui permet aussi l'usage commercial (Papers Past : non)
                $rows[] = ['title' => sc2_txt($r['title'] ?? ''), 'date' => sc2_txt($r['display_date'] ?? '', 60), 'creator' => sc2_txt($r['creator'] ?? '', 120),
                    'thumb' => '', 'url' => sc2_url($r['landing_url'] ?? ''), 'licence' => sc2_txt($r['usage'] ?? '', 120) ?: i18n_t('Usage commercial permis'), 'licence_url' => sc2_url($r['rights_url'] ?? ''),
                    'source' => 'DigitalNZ — ' . sc2_txt($r['content_partner'] ?? '', 120), 'keep' => false, 'item' => ''];
            }
            break;
        case 'ddb':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://api.deutsche-digitale-bibliothek.de/2/search/index/search/select?' . http_build_query(['q' => $q, 'rows' => 20, 'offset' => ($page - 1) * 20])), 'hosts' => $svc['hosts'], 'headers' => ['Accept: application/json']]));
            $resp = is_array($j['response'] ?? null) ? $j['response'] : $j;
            $docs = is_array($resp['docs'] ?? null) ? $resp['docs'] : (is_array($j['results'][0]['docs'] ?? null) ? $j['results'][0]['docs'] : []);
            $found = (int) ($resp['numFound'] ?? $j['numberOfResults'] ?? count($docs));
            foreach (array_slice($docs, 0, 20) as $d) {
                if (!is_array($d)) { continue; }
                $iid = (string) ($d['id'] ?? '');
                if (!preg_match('/^[A-Z0-9]{20,40}$/', $iid)) { continue; }
                $rows[] = ['title' => sc2_txt($d['label'] ?? $d['title'] ?? ''), 'date' => sc2_txt($d['begin_time'] ?? $d['time'] ?? '', 40), 'creator' => sc2_txt($d['provider'] ?? $d['provider_fct'] ?? $d['subtitle'] ?? '', 120),
                    'thumb' => '', 'url' => 'https://www.deutsche-digitale-bibliothek.de/item/' . $iid, 'licence' => i18n_t('Notice CC0 ; document : voir ses droits'), 'licence_url' => 'https://www.deutsche-digitale-bibliothek.de/content/terms/api',
                    'source' => 'Powered by Deutsche Digitale Bibliothek', 'keep' => false, 'item' => ''];
            }
            break;
        case 'rijks':
            $j = sc2_json(sc2_http(['url' => sc2_official('https://data.rijksmuseum.nl/search/collection?' . http_build_query(['title' => $q, 'imageAvailable' => 'true'])), 'hosts' => $svc['hosts'], 'headers' => ['Accept: application/ld+json, application/json']]));
            $found = (int) ($j['partOf']['totalItems'] ?? 0);
            $items = is_array($j['orderedItems'] ?? null) ? $j['orderedItems'] : [];
            foreach (array_slice($items, ($page - 1) * 8, 8) as $it) {
                $iid = is_array($it) ? (string) ($it['id'] ?? '') : '';
                if (!preg_match('#^https://id\.rijksmuseum\.nl/(\d{3,20})$#', $iid, $m)) { continue; }
                $rows[] = sc2_rijks_row($svc, $m[1]);
            }
            break;
    }
    return ['rows' => $rows, 'found' => $found, 'page' => $page, 'sent' => $q, 'source' => $svc['name'], 'licence' => $svc['licence'], 'licence_url' => $svc['licence_url'],
        'attribution' => i18n_t('Recherche envoyée à {s} : « {q} ». Réponse non gardée.', ['s' => $svc['name'], 'q' => $q])];
}

/** une notice du Smithsonian ; « keep » seulement si l'image est marquée CC0 */
function sc2_si_row(array $r): ?array
{
    $c = is_array($r['content'] ?? null) ? $r['content'] : [];
    $dn = is_array($c['descriptiveNonRepeating'] ?? null) ? $c['descriptiveNonRepeating'] : [];
    $media = $dn['online_media']['media'][0] ?? null;
    $cc0 = is_array($media) && strtoupper((string) ($media['usage']['access'] ?? '')) === 'CC0';
    $iid = (string) ($r['id'] ?? '');
    if (!preg_match('/^[A-Za-z0-9._:-]{3,120}$/', $iid)) { return null; }
    $ft = is_array($c['freetext'] ?? null) ? $c['freetext'] : [];
    $thumb = is_array($media) ? sc2_url($media['thumbnail'] ?? '') : '';
    return ['title' => sc2_txt($r['title'] ?? $dn['title']['content'] ?? ''), 'date' => sc2_txt($ft['date'][0]['content'] ?? '', 60), 'creator' => sc2_txt($ft['name'][0]['content'] ?? '', 120),
        'thumb' => $cc0 && preg_match('#^https://ids\.si\.edu/ids/deliveryService\?#', $thumb) ? 'api.php?action=sc2_search_thumb&svc=smithsonian&u=' . rawurlencode($thumb) : '', 'url' => sc2_url($dn['record_link'] ?? $dn['guid'] ?? ''), 'licence' => $cc0 ? 'CC0' : i18n_t('Pas CC0 : voir la notice'),
        'licence_url' => $cc0 ? 'https://creativecommons.org/publicdomain/zero/1.0/' : '', 'source' => 'Smithsonian — ' . sc2_txt($dn['data_source'] ?? $dn['unit_code'] ?? '', 120), 'keep' => $cc0, 'item' => $iid];
}

/** une image d'Openverse ; écartée si sa licence ne permet pas tout usage */
function sc2_ov_row(array $r): ?array
{
    $lic = strtolower((string) ($r['license'] ?? ''));
    $iid = (string) ($r['id'] ?? '');
    if (!in_array($lic, SC2_OV_LICENCES, true) || !preg_match('/^[0-9a-f-]{36}$/', $iid)) { return null; }
    $name = $lic === 'cc0' ? 'CC0' : ($lic === 'pdm' ? i18n_t('Domaine public') : 'CC ' . strtoupper($lic) . ' ' . sc2_txt($r['license_version'] ?? '', 8));
    return ['title' => sc2_txt($r['title'] ?? ''), 'date' => '', 'creator' => sc2_txt($r['creator'] ?? '', 120), 'thumb' => 'api.php?action=sc2_search_thumb&svc=openverse&id=' . $iid,
        'url' => sc2_url($r['foreign_landing_url'] ?? ''), 'licence' => trim($name), 'licence_url' => sc2_url($r['license_url'] ?? ''), 'source' => 'Openverse — ' . sc2_txt($r['source'] ?? $r['provider'] ?? '', 80),
        'keep' => true, 'item' => $iid];
}

/** une œuvre du Rijksmuseum (Linked Art) : titre, date, auteur ; lien vers sa page */
function sc2_rijks_row(array $svc, string $num): array
{
    $row = ['title' => '#' . $num, 'date' => '', 'creator' => '', 'thumb' => '', 'url' => 'https://id.rijksmuseum.nl/' . $num, 'licence' => 'CC0', 'licence_url' => 'https://creativecommons.org/publicdomain/zero/1.0/',
        'source' => 'Rijksmuseum', 'keep' => false, 'item' => ''];
    try {
        $j = sc2_json(sc2_http(['url' => sc2_official('https://data.rijksmuseum.nl/' . $num . '?' . http_build_query(['_profile' => 'la', '_mediatype' => 'application/ld+json'])), 'hosts' => $svc['hosts'], 'headers' => ['Accept: application/ld+json']]));
        foreach (is_array($j['identified_by'] ?? null) ? $j['identified_by'] : [] as $n) { if (is_array($n) && ($n['type'] ?? '') === 'Name' && trim((string) ($n['content'] ?? '')) !== '') { $row['title'] = sc2_txt($n['content']); break; } }
        $pb = is_array($j['produced_by'] ?? null) ? $j['produced_by'] : [];
        $row['date'] = sc2_txt($pb['timespan']['identified_by'][0]['content'] ?? '', 60);
        $who = $pb['part'][0]['carried_out_by'][0] ?? $pb['carried_out_by'][0] ?? null;
        if (is_array($who)) { $row['creator'] = sc2_txt($who['_label'] ?? $who['notation'] ?? '', 120); }
    } catch (Throwable $_) { /* la notice reste avec son numéro et son lien */ }
    return $row;
}

/** Openverse : « client_id:client_secret » → un jeton (jamais gardé : demandé à chaque recherche) */
function sc2_openverse_token(string $key): string
{
    $i = strpos($key, ':');
    if ($i === false) { throw new LcndaBadInput(i18n_t('Clé Openverse : écris client_id:client_secret.')); }
    $r = sc2_json(sc2_http(['url' => sc2_official('https://api.openverse.org/v1/auth_tokens/token/'), 'hosts' => ['api.openverse.org'], 'method' => 'POST', 'secret' => $key,
        'headers' => ['Content-Type: application/x-www-form-urlencoded'], 'body' => http_build_query(['grant_type' => 'client_credentials', 'client_id' => substr($key, 0, $i), 'client_secret' => substr($key, $i + 1)])]));
    $t = (string) ($r['access_token'] ?? '');
    if (!preg_match('/^[A-Za-z0-9._~+\/=-]{8,400}$/', $t)) { throw new RuntimeException(i18n_t('Clé refusée par le service (vérifie-la dans « 🔑 Mes clés »).')); }
    return $t;
}

/** GET sc2_search_thumb {svc, id | u} : une vignette, par le serveur officiel (la page ne joint jamais un site tiers) ; rien n'est gardé */
function sc2_search_thumb(PDO $pdo, array $g): never
{
    try {
        $svc = (string) ($g['svc'] ?? '');
        if ($svc === 'openverse') {
            $iid = (string) ($g['id'] ?? '');
            if (!preg_match('/^[0-9a-f-]{36}$/', $iid)) { throw new LcndaBadInput('id'); }
            sc2_need($pdo, 'openverse');
            $r = sc2_http(['url' => sc2_official('https://api.openverse.org/v1/images/' . $iid . '/thumb/'), 'hosts' => ['api.openverse.org'], 'max' => 2 * 1024 * 1024, 'timeout' => 15]);
        } elseif ($svc === 'smithsonian') {
            $u = (string) ($g['u'] ?? '');
            if (!preg_match('#^https://ids\.si\.edu/ids/deliveryService\?[A-Za-z0-9=&_.:%-]{3,300}$#', $u)) { throw new LcndaBadInput('u'); }
            sc2_need($pdo, 'smithsonian');
            $r = sc2_http(['url' => sc2_official($u), 'hosts' => ['ids.si.edu'], 'max' => 2 * 1024 * 1024, 'timeout' => 15]);
        } else { throw new LcndaBadInput('svc'); }
        $ext = $r['code'] === 200 ? sc2_image_ext($r['body']) : '';
        if ($ext === '') { http_response_code(404); exit; }
        header('Content-Type: image/' . ($ext === 'jpg' ? 'jpeg' : $ext));
        header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=3600');
        echo $r['body']; exit;
    } catch (Throwable $_) { http_response_code(404); exit; }
}

/** POST sc2_keep {id, item, person_id} : garder l'image dans les médias, avec source, licence et auteur */
function sc2_keep(PDO $pdo, array $d): array
{
    $id = (string) ($d['id'] ?? '');
    $iid = (string) ($d['item'] ?? '');
    $pid = safe_int($d['person_id'] ?? 0);
    if (!in_array($id, ['smithsonian', 'openverse'], true)) { throw new LcndaBadInput(i18n_t('Ce service donne seulement la notice et son lien.')); }
    $ready = sc2_need($pdo, $id); $key = (string) ($ready['key'] ?? ''); $svc = sc2_svc($id);
    if ($id === 'smithsonian') {
        if (!preg_match('/^[A-Za-z0-9._:-]{3,120}$/', $iid)) { throw new LcndaBadInput(i18n_t('Notice illisible.')); }
        $j = sc2_json(sc2_http(['url' => sc2_official('https://api.si.edu/openaccess/api/v1.0/content/' . rawurlencode($iid) . '?' . http_build_query(['api_key' => $key])), 'hosts' => $svc['hosts'], 'secret' => $key]));
        $row = sc2_si_row(is_array($j['response'] ?? null) ? $j['response'] : []);
        $media = $j['response']['content']['descriptiveNonRepeating']['online_media']['media'][0] ?? [];
        $img = is_array($media) ? sc2_url($media['content'] ?? '') : '';
        if (!$row || !$row['keep'] || !preg_match('#^https://ids\.si\.edu/ids/deliveryService\?#', $img)) { throw new LcndaBadInput(i18n_t('Cette image n’est pas marquée CC0 : seulement le lien.')); }
        $r = sc2_whole(sc2_http(['url' => sc2_official($img . (str_contains($img, 'max=') ? '' : '&max=2000')), 'hosts' => ['ids.si.edu'], 'max' => 25 * 1024 * 1024, 'timeout' => 60]));
    } else {
        if (!preg_match('/^[0-9a-f-]{36}$/', $iid)) { throw new LcndaBadInput(i18n_t('Notice illisible.')); }
        $h = ['Accept: application/json']; if ($key !== '') { $h[] = 'Authorization: Bearer ' . sc2_openverse_token($key); }
        $j = sc2_json(sc2_http(['url' => sc2_official('https://api.openverse.org/v1/images/' . $iid . '/'), 'hosts' => $svc['hosts'], 'headers' => $h, 'secret' => $key]));
        $row = sc2_ov_row($j);
        if (!$row) { throw new LcndaBadInput(i18n_t('La licence de cette image ne permet pas tout usage : seulement le lien.')); }
        $r = sc2_whole(sc2_http(['url' => sc2_official('https://api.openverse.org/v1/images/' . $iid . '/thumb/?full_size=true'), 'hosts' => $svc['hosts'], 'max' => 15 * 1024 * 1024, 'timeout' => 40]));
    }
    if ($r['code'] !== 200) { throw new RuntimeException(sc2_http_error($r['code'])); }
    $out = sc2_store_image($pdo, $r['body'], ['title' => $row['title'], 'source' => $row['source'], 'licence' => $row['licence'], 'licence_url' => $row['licence_url'], 'creator' => $row['creator'],
        'url' => $row['url'], 'date' => $row['date'], 'ref' => 'sc2:' . $id . ':' . $iid], $pid);
    return $out + ['title' => $row['title'], 'licence' => $row['licence']];
}

/* ═════════════════════ 🌦 NOAA : le temps d'un événement hors de France ═════════════════════ */

/** GET sc2_noaa_event {id} → {ok, station, km, day:{tx, tn, rr, sn}, date, source, licence} ; rien n'est gardé */
function sc2_noaa_event(PDO $pdo, array $g): array
{
    sc2_need($pdo, 'noaa');
    require_once __DIR__ . '/meteo.php';
    $rows = meteo_event_rows($pdo, [safe_int($g['id'] ?? 0)]);
    $e = $rows[0] ?? null;
    if (!$e) { throw new LcndaBadInput(i18n_t('Événement introuvable.')); }
    if (envoi_evenement_prive($pdo, (int) $e['id'])) { throw new LcndaBadInput(i18n_t('Événement confidentiel : rien n’est envoyé à un service extérieur.')); }
    $ids = [(int) ($e['person_id'] ?? 0)];
    if ((int) ($e['family_id'] ?? 0) > 0) { $st = $pdo->prepare('SELECT partner1_id, partner2_id FROM families WHERE id=?'); $st->execute([(int) $e['family_id']]); $f = $st->fetch(PDO::FETCH_ASSOC) ?: []; $st->closeCursor(); $ids[] = (int) ($f['partner1_id'] ?? 0); $ids[] = (int) ($f['partner2_id'] ?? 0); }
    sc2_privacy_check($pdo, array_filter($ids), '', false);
    $date = meteo_event_date($e);
    if (!$date) { throw new LcndaBadInput(i18n_t('Il faut une date complète (jour, mois, année).')); }
    $lat = $e['precise_lat'] !== null && $e['precise_lat'] !== '' ? (float) $e['precise_lat'] : ($e['lat'] !== null && $e['lat'] !== '' ? (float) $e['lat'] : null);
    $lon = $e['precise_lon'] !== null && $e['precise_lon'] !== '' ? (float) $e['precise_lon'] : ($e['lon'] !== null && $e['lon'] !== '' ? (float) $e['lon'] : null);
    if ($lat === null || $lon === null) { throw new LcndaBadInput(i18n_t('Le lieu n’a pas de coordonnées : place-le sur la carte d’abord.')); }
    return sc2_noaa_day(round($lat, 2), round($lon, 2), $date);
}

function sc2_noaa_day(float $lat, float $lon, string $date): array
{
    sc2_throttle('noaa');
    $box = sprintf('%.2f,%.2f,%.2f,%.2f', min(90, $lat + 0.5), max(-180, $lon - 0.7), max(-90, $lat - 0.5), min(180, $lon + 0.7));
    $q = ['dataset' => 'daily-summaries', 'boundingBox' => $box, 'startDate' => $date, 'endDate' => $date, 'dataTypes' => 'TMAX,TMIN,PRCP,SNOW,SNWD', 'format' => 'json', 'units' => 'metric', 'includeStationName' => 'true', 'includeStationLocation' => '1'];
    $r = sc2_http(['url' => sc2_official('https://www.ncei.noaa.gov/access/services/data/v1?' . http_build_query($q)), 'hosts' => ['www.ncei.noaa.gov'], 'timeout' => 40, 'max' => 4 * 1024 * 1024]);
    $list = sc2_json($r);
    $best = null; $bestKm = 1e9;
    foreach (array_slice($list, 0, 500) as $row) {
        if (!is_array($row) || !isset($row['LATITUDE'], $row['LONGITUDE']) || (!isset($row['TMAX']) && !isset($row['TMIN']) && !isset($row['PRCP']))) { continue; }
        $km = 6371 * 2 * asin(sqrt(sin(deg2rad(((float) $row['LATITUDE'] - $lat) / 2)) ** 2 + cos(deg2rad($lat)) * cos(deg2rad((float) $row['LATITUDE'])) * sin(deg2rad(((float) $row['LONGITUDE'] - $lon) / 2)) ** 2));
        if ($km < $bestKm) { $best = $row; $bestKm = $km; }
    }
    $base = ['date' => $date, 'source' => 'NOAA NCEI — Global Historical Climatology Network Daily (GHCNd)', 'licence' => i18n_t('Domaine public aux États-Unis ; CC0 ailleurs'),
        'url' => 'https://www.ncei.noaa.gov/products/land-based-station/global-historical-climatology-network-daily', 'sent' => sprintf('%.2f, %.2f · %s', $lat, $lon, $date)];
    if (!$best) { return $base + ['ok' => false, 'why' => i18n_t('Aucune station NOAA à moins de 60 km n’a de relevé ce jour-là.')]; }
    $n = static fn($k) => isset($best[$k]) && is_numeric(trim((string) $best[$k])) ? round((float) $best[$k], 1) : null;
    return $base + ['ok' => true, 'station' => sc2_txt($best['NAME'] ?? $best['STATION'] ?? '', 80), 'station_id' => sc2_txt($best['STATION'] ?? '', 20), 'km' => round($bestKm, 1),
        'day' => ['tx' => $n('TMAX'), 'tn' => $n('TMIN'), 'rr' => $n('PRCP'), 'sn' => $n('SNOW'), 'snwd' => $n('SNWD')]];
}
