<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * 🐾 Espèces animales (🧰 Données → 🌾 Champs, bêtes et plantes ; bouton « 🐾 L'espèce » de la fiche d'un animal) — la fiche d'une
 * espèce : noms (français, latin, autres noms), classification, courte description, taille, poids, longévité, statut UICN,
 * domestication, photos libres (auteur, licence, ↗) et carte des observations. Écran : assets/js/heritage-especes-animales.js
 * (style : assets/css/especes-animales.css). Sources et licences relues : docs/especes-animales.md.
 *
 * EN LIGNE, à la demande, puis gardé sur l'ordinateur (dossier « cache/especes-animales ») — API officielles seulement :
 *  - Wikidata (CC0 1.0) : recherche (wbsearchentities), faits de l'espèce (wbgetentities) ;
 *  - Wikipédia en français (CC BY-SA 4.0) : le début de l'article (TextExtracts), avec son lien ;
 *  - Wikimedia Commons : les images de l'espèce (P18, fichiers « dépeint » P180) et sa carte de répartition (P181) — SEULEMENT
 *    CC0, domaine public, CC BY et CC BY-SA (licence lue sur chaque fichier : extmetadata License) ; auteur, licence et lien gardés ;
 *    la vignette (480 px) est gardée dans le cache : elle s'affiche ensuite sans Internet ;
 *  - GBIF : la classification (GBIF Backbone Taxonomy, CC BY 4.0) et les observations (occurrence/search, jeux de données
 *    CC0 1.0 et CC BY 4.0 SEULEMENT : license=CC0_1_0&license=CC_BY_4_0, relu sur chaque observation).
 *  Seul le nom tapé (ou le numéro Wikidata / GBIF de l'espèce) part sur Internet : jamais une fiche, un animal, une personne.
 *  En mode consultation et pour un appareil invité (kiosk_state) : RIEN ne part, seulement ce qui est gardé.
 *  iNaturalist : seulement un lien ↗ (la page de l'espèce) — rien n'est demandé à son API.
 *
 *  - GET esp_search&q=            → {ok, rows:[{qid, fr, la, desc, cached}], local, offline?}
 *  - GET esp_card&qid=[&fresh=1]  → {ok, card:{…}, cached, fetched_at} (ou {ok:false, offline:true, message})
 *  - GET esp_map&qid=             → {ok, points:[{lat, lon, n}], total, countries, url, licences}
 *  - GET esp_img&f=<nom>          → l'image gardée · GET esp_cached → {rows} (les espèces gardées) · GET esp_about
 *  - POST esp_pet_set {pet_id, qid, label} → {ok, before:{qid, label}} (↶ Annuler : le même appel avec « before »)
 *  🌱 Les plantes passent par les mêmes appels avec « kind=plante » (recherche, fiche, carte) ; leurs liens avec une personne, un lieu,
 *  une maison ou un jardin : lib/especes_plantes.php (esp_plants, esp_plant_save, esp_plant_delete, esp_plant_restore).
 *  📚 Le catalogue livré (lib/especes-catalogue.json : animaux de compagnie, de ferme, de basse-cour, races, faune et flore communes,
 *  potager, verger, cultures d'autrefois, arbres, fleurs, plantes d'intérieur, variétés anciennes) et le pack facultatif « photos et
 *  aires de répartition » (tv-especes_animaux, tv-especes_plantes : 📦 grands packs) : lib/especes_pack.php — lus SANS Internet.
 *  - GET esp_catalog&kind=&cat=&q=[&g=&pays=] · GET esp_pack_info · GET esp_pimg&k=&f= (une image du pack)
 *  🌍 Le catalogue du monde (lib/especes_monde.php : faune sauvage, races de tous les pays, plantes, variétés ; Wikidata CC0) : cherché
 *  avec le catalogue livré (esp_catalog, esp_search), sans Internet ; filtre par groupe (g) et par pays d'origine (pays) des races.
 *  Sans Internet, sans fiche gardée (ou en mode consultation) : esp_card rend {ok:false, …, fallback: la fiche courte du catalogue (noms,
 *  sorte, liens ↗) et, si le pack est installé, sa photo et sa carte de répartition (créditées)} ; esp_map rend les observations du pack.
 * Essais : GENEALOGY_TEST=1 + LCNDA_TEST_ESP_DIR (un fichier <étape> par appel ; absent = hors ligne) — tests/test-especes-animales.js.
 */

require_once __DIR__ . '/especes_pack.php';
require_once __DIR__ . '/especes_plantes.php';

const ESP_UA = 'LCNDA-genealogie/1.0 (application de bureau ; fiche d-une espece a la demande ; https://github.com/victorbaissait/lcnda)';
const ESP_HOSTS = ['www.wikidata.org', 'fr.wikipedia.org', 'commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org', 'api.gbif.org'];
const ESP_TTL = ['search' => 30 * 86400, 'card' => 90 * 86400, 'map' => 90 * 86400];
/** licences Commons acceptées (code extmetadata « License ») : CC0, domaine public, CC BY, CC BY-SA — jamais NC, ND, GFDL seule, « fair use » */
const ESP_FREE_LIC = '/^(cc0|pd|cc-pd|public domain|cc-by(-sa)?(-\d(\.\d)?)?(-[a-z]{2,3})?)$/i';
/** unités Wikidata → symbole */
const ESP_UNITS = ['Q11573' => 'm', 'Q174728' => 'cm', 'Q174789' => 'mm', 'Q218593' => 'po', 'Q3710' => 'pied', 'Q11570' => 'kg', 'Q41803' => 'g', 'Q100995' => 'lb', 'Q191118' => 't',
    'Q577' => 'ans', 'Q5151' => 'mois', 'Q23387' => 'semaines', 'Q573' => 'jours'];
const ESP_FACTS = ['P2043' => 'Longueur', 'P2048' => 'Hauteur', 'P2050' => 'Envergure', 'P2067' => 'Masse', 'P2250' => 'Espérance de vie', 'P4214' => 'Longévité record'];
/** domestiqué : « mammifère domestique », « animal domestique », « animal d'élevage » */
const ESP_DOMESTIC = ['Q57814795', 'Q622852', 'Q1057090'];
const ESP_SOURCES = [
    'wikidata' => ['label' => 'Wikidata', 'licence' => 'CC0 1.0', 'url' => 'https://www.wikidata.org/wiki/Wikidata:Licensing'],
    'wikipedia' => ['label' => 'Wikipédia', 'licence' => 'CC BY-SA 4.0', 'url' => 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr'],
    'commons' => ['label' => 'Wikimedia Commons', 'licence' => 'CC0, domaine public, CC BY, CC BY-SA (licence de chaque image)', 'url' => 'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia'],
    'gbif_backbone' => ['label' => 'GBIF Backbone Taxonomy (GBIF Secretariat)', 'licence' => 'CC BY 4.0', 'url' => 'https://doi.org/10.15468/39omei'],
    'gbif' => ['label' => 'GBIF.org — observations', 'licence' => 'CC0 1.0 et CC BY 4.0 seulement', 'url' => 'https://www.gbif.org/'],
];

/* ═════════════════════ hors ligne imposé, cache ═════════════════════ */

/** mode consultation ou appareil invité : rien ne part sur Internet */
function esp_no_net(): bool { return function_exists('kiosk_state') && !empty(kiosk_state()['on']); }
function esp_cache_dir(bool $create = false): string
{
    $d = rtrim((string) (defined('SHARED_DATA_DIR') ? SHARED_DATA_DIR : (defined('DATA_DIR') ? DATA_DIR : sys_get_temp_dir())), '/') . '/cache/especes-animales';
    if ($create && !is_dir($d)) { @mkdir($d . '/img', 0775, true); }
    return $d;
}
function esp_offline_msg(): string
{
    return esp_no_net() ? i18n_t('Mode consultation : rien n’est demandé sur Internet, seulement ce qui est déjà gardé sur cet ordinateur.')
        : i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.');
}
function esp_cached(string $kind, string $key, callable $make, bool $fresh = false): array
{
    $f = esp_cache_dir() . '/' . $kind . '-' . sha1($key) . '.json';
    $c = null;
    if (is_file($f)) { $j = json_decode((string) @file_get_contents($f), true); if (is_array($j) && isset($j['data'])) { $c = $j; } }
    // une fiche incomplète (un site très demandé, hors ligne en cours de route) : redemandée le lendemain, pas dans trois mois
    $ttl = !empty($c['data']['partial']) ? 86400 : (ESP_TTL[$kind] ?? 30 * 86400);
    $stale = !$c || $fresh || (int) $c['at'] <= time() - $ttl;
    if ($c && (!$stale || esp_no_net())) { return $c['data'] + ['cached' => true, 'fetched_at' => (int) $c['at']]; }
    if (esp_no_net()) { return ['ok' => false, 'offline' => true, 'kiosk' => true, 'message' => esp_offline_msg()]; }
    try {
        $data = $make();
    } catch (Throwable $e) {
        if ($c) { return $c['data'] + ['cached' => true, 'stale' => true, 'fetched_at' => (int) $c['at']]; }
        return ['ok' => false, 'offline' => true, 'message' => $e->getMessage()];
    }
    esp_cache_dir(true);
    @file_put_contents($f, json_encode(['key' => $key, 'at' => time(), 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    return $data + ['cached' => false, 'fetched_at' => time()];
}

/* ═════════════════════ le réseau (API officielles, User-Agent qui dit qui on est) ═════════════════════ */

function esp_test_dir(): string
{
    $dir = (string) getenv('LCNDA_TEST_ESP_DIR');
    return getenv('GENEALOGY_TEST') === '1' && $dir !== '' ? $dir : '';
}
function esp_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    $s = (string) (class_exists('Normalizer') ? preg_replace('/\p{Mn}+/u', '', (string) Normalizer::normalize($s, Normalizer::FORM_D)) : $s);
    return trim((string) preg_replace('/[^a-z0-9]+/', '-', $s), '-');
}
/** le nom de l'étape (fichier de l'essai) : préfixe + clé lisible */
function esp_step(string $prefix, string $key): string { return $prefix . '-' . substr(esp_fold($key), 0, 60) . '.json'; }
function esp_http(string $step, string $url, string $accept = 'application/json', int $max = 4_000_000): string
{
    if (esp_no_net()) { throw new RuntimeException(esp_offline_msg()); }
    $step = (string) preg_replace('/[^A-Za-z0-9_.-]/', '', $step);
    if (($dir = esp_test_dir()) !== '') {
        @file_put_contents($dir . '/calls.log', $step . ' ' . $url . "\n", FILE_APPEND);
        if (!is_file($dir . '/' . $step)) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.')); }
        return (string) file_get_contents($dir . '/' . $step);
    }
    if (!function_exists('curl_init')) { throw new RuntimeException(i18n_t('Recherche impossible : PHP n’a pas l’extension curl.')); }
    if (!in_array(strtolower((string) parse_url($url, PHP_URL_HOST)), ESP_HOSTS, true)) { throw new RuntimeException('Adresse refusée.'); }
    $body = ''; $too = false;
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => false, CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => 40, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_USERAGENT => ESP_UA, CURLOPT_HTTPHEADER => ['Accept: ' . $accept],
        CURLOPT_WRITEFUNCTION => function ($c, $chunk) use (&$body, &$too, $max) { $body .= $chunk; if (strlen($body) > $max) { $too = true; return 0; } return strlen($chunk); }]
        + (function_exists('lcnda_curl_tls') ? lcnda_curl_tls() : []));
    curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE); $err = curl_errno($ch) ? curl_strerror(curl_errno($ch)) : '';
    unset($ch);
    if ($too) { throw new RuntimeException(i18n_t('Réponse trop grosse.')); }
    if ($code === 0) { throw new RuntimeException(i18n_t('Pas de connexion à Internet : réessaie quand tu seras connecté.') . ($err !== '' ? " ({$err})" : '')); }
    if ($code === 429 || $code === 503 || $code === 504) { throw new RuntimeException(i18n_t('Le site est très demandé en ce moment : réessaie dans une minute.')); }
    if ($code < 200 || $code >= 300) { throw new RuntimeException(i18n_t('Le site répond {code}.', ['code' => (string) $code])); }
    if ($err !== '') { throw new RuntimeException(i18n_t('Téléchargement interrompu : réessaie.')); } // « 200 », puis la connexion est tombée : ce n'est pas le fichier entier
    return $body;
}
function esp_json(string $step, string $url): array
{
    $j = json_decode(esp_http($step, $url), true);
    if (!is_array($j)) { throw new RuntimeException(i18n_t('Réponse illisible du site.')); }
    if (isset($j['error']['info'])) { throw new RuntimeException(mb_substr((string) $j['error']['info'], 0, 200)); }
    return $j;
}
function esp_wd(string $step, array $q): array { return esp_json($step, 'https://www.wikidata.org/w/api.php?' . http_build_query($q + ['format' => 'json', 'formatversion' => '2'])); }
function esp_text(string $html, int $max = 300): string
{
    $html = (string) preg_replace('#<span[^>]*display:\s*none[^>]*>.*?</span>#is', '', $html);
    $t = html_entity_decode(strip_tags(str_replace(['<br>', '<br/>', '<br />'], ' ', $html)), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $t = trim((string) preg_replace('/\s+/u', ' ', $t));
    if (preg_match('/^(.{3,}?)\s?\1$/u', $t, $m)) { $t = $m[1]; }
    return mb_substr($t, 0, $max);
}
function esp_qid(mixed $v): string { $v = strtoupper(trim((string) (is_scalar($v) ? $v : ''))); return preg_match('/^Q[1-9]\d{0,11}$/', $v) ? $v : ''; }

/* ═════════════════════ les espèces gardées (pour chercher sans Internet) ═════════════════════ */

function esp_index(): array
{
    $j = json_decode((string) @file_get_contents(esp_cache_dir() . '/index.json'), true);
    return is_array($j) ? $j : [];
}
function esp_index_put(array $card): void
{
    if (!empty($card['minimal'])) { return; }
    $ix = esp_index();
    $kg = (string) ($card['kingdom'] ?? '');
    $ix[$card['qid']] = ['qid' => $card['qid'], 'fr' => $card['names']['fr'] ?? '', 'la' => $card['names']['la'] ?? '', 'desc' => $card['desc'] ?? '',
        'kind' => $kg === 'Animalia' ? 'animal' : ($kg === 'Plantae' ? 'plante' : (string) ($card['kind'] ?? '')),
        'other' => array_slice($card['names']['other'] ?? [], 0, 12), 'img' => $card['photos'][0]['file'] ?? '', 'at' => time()];
    esp_cache_dir(true);
    @file_put_contents(esp_cache_dir() . '/index.json', json_encode($ix, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}
function esp_local_search(string $q, string $kind = ''): array
{
    $f = esp_fold($q); $out = [];
    foreach (esp_index() as $r) {
        if ($kind !== '' && ($r['kind'] ?? '') !== '' && $r['kind'] !== $kind) { continue; }
        if ($kind === 'plante' && ($r['kind'] ?? '') === '') { continue; } // gardée avant les plantes : un animal
        $hay = esp_fold(implode(' ', [$r['fr'] ?? '', $r['la'] ?? '', implode(' ', $r['other'] ?? [])]));
        if ($f === '' || str_contains($hay, $f)) { $out[] = ['qid' => $r['qid'], 'fr' => $r['fr'], 'la' => $r['la'], 'desc' => $r['desc'], 'img' => $r['img'] ?? '', 'cached' => true]; }
    }
    usort($out, static fn($a, $b) => strcmp(esp_fold($a['fr'] ?: $a['la']), esp_fold($b['fr'] ?: $b['la'])));
    return array_slice($out, 0, 60);
}
function esp_cached_list(array $q = []): array { return ['ok' => true, 'rows' => esp_local_search('', isset($q['kind']) ? esp_kind($q['kind']) : ''), 'no_net' => esp_no_net()]; }

/* ═════════════════════ chercher ═════════════════════ */

/** pas un animal (description Wikidata) : plantes, champignons, bactéries… */
function esp_not_animal(string $desc): bool { return (bool) preg_match('/\b(plantes?|v[ée]g[ée]ta|champignon|arbre|arbuste|algue|bact[ée]rie|virus|fleur|lichen|mousse|fougère|plant|fungus|tree|bacteri|cultivar|c[ée]page|vari[ée]t[ée] de)/iu', $desc); }
/** une plante (description Wikidata) : espèce de plantes, arbre, cultivar, cépage… */
function esp_is_plant(string $desc): bool { return (bool) preg_match('/\b(plantes?|v[ée]g[ée]ta|arbre|arbuste|arbrisseau|fleur|fougère|herbac[ée]e|graminée|liane|cultivar|c[ée]page|vari[ée]t[ée] de|plant|tree|shrub|conif[eè]re|l[ée]gume|c[ée]r[ée]ale)/iu', $desc)
    && !preg_match('/\b(mammif[eè]re|oiseau|poisson|insecte|reptile|amphibien|race (de|bovine|ovine|chevaline|canine|porcine|caprine))/iu', $desc); }
function esp_is_taxon(array $claims): bool
{
    if (!empty($claims['P225'])) { return true; }
    foreach (['P31', 'P279'] as $p) { foreach ($claims[$p] ?? [] as $s) { if (in_array((string) ($s['mainsnak']['datavalue']['value']['id'] ?? ''), array_merge(['Q16521', 'Q55983715', 'Q4886', 'Q10978', 'Q38829'], ESP_DOMESTIC), true)) { return true; } } }
    return false;
}
function esp_claim(array $claims, string $p): mixed { foreach ($claims[$p] ?? [] as $s) { if (($s['rank'] ?? '') !== 'deprecated' && isset($s['mainsnak']['datavalue']['value'])) { return $s['mainsnak']['datavalue']['value']; } } return null; }
function esp_claims(array $claims, string $p): array { $o = []; foreach ($claims[$p] ?? [] as $s) { if (($s['rank'] ?? '') !== 'deprecated' && isset($s['mainsnak']['datavalue']['value'])) { $o[] = $s; } } return $o; }

function esp_search(array $q): array
{
    $kind = esp_kind($q['kind'] ?? '');
    $text = trim((string) preg_replace('/\s+/u', ' ', (string) ($q['q'] ?? '')));
    if (mb_strlen($text) < 2) { return ['ok' => true, 'rows' => esp_local_search('', $kind), 'local' => true]; }
    $text = mb_substr($text, 0, 80);
    // d'abord le catalogue livré (sans Internet), puis les espèces déjà gardées, puis Wikidata
    $local = esp_catalog(['kind' => $kind, 'q' => $text])['rows'];
    foreach (esp_local_search($text, $kind) as $x) {
        $i = array_search($x['qid'], array_column($local, 'qid'), true);
        if ($i === false) { $local[] = $x; }
        else { $local[$i]['cached'] = true; if (($local[$i]['img'] ?? '') === '' && ($x['img'] ?? '') !== '') { $local[$i]['img'] = $x['img']; } } // (une espèce du catalogue déjà gardée)
    }
    $r = esp_cached('search', ($kind === 'plante' ? 'plante:' : '') . esp_fold($text), static function () use ($text, $kind) {
        $s = esp_wd(esp_step('wd-search', $text), ['action' => 'wbsearchentities', 'search' => $text, 'language' => 'fr', 'uselang' => 'fr', 'type' => 'item', 'limit' => 20]);
        $ids = array_values(array_filter(array_map(static fn($x) => esp_qid($x['id'] ?? ''), $s['search'] ?? [])));
        if (!$ids) { return ['ok' => true, 'rows' => []]; }
        $e = esp_wd(esp_step('wd-search-ent', $text), ['action' => 'wbgetentities', 'ids' => implode('|', $ids), 'props' => 'claims|labels|descriptions', 'languages' => 'fr|en']);
        $rows = [];
        foreach ($ids as $id) {
            $it = $e['entities'][$id] ?? null; if (!is_array($it) || !esp_is_taxon($it['claims'] ?? [])) { continue; }
            $desc = (string) ($it['descriptions']['fr']['value'] ?? $it['descriptions']['en']['value'] ?? '');
            if ($kind === 'plante' ? !esp_is_plant($desc) : esp_not_animal($desc)) { continue; }
            $la = (string) (esp_claim($it['claims'] ?? [], 'P225') ?? '');
            $rows[] = ['qid' => $id, 'fr' => (string) ($it['labels']['fr']['value'] ?? ''), 'la' => $la, 'en' => (string) ($it['labels']['en']['value'] ?? ''), 'desc' => mb_substr($desc, 0, 160)];
        }
        return ['ok' => true, 'rows' => $rows];
    });
    $seen = array_column($local, 'qid');
    $rows = $local;
    foreach (($r['rows'] ?? []) as $row) { if (!in_array($row['qid'], $seen, true)) { $seen[] = $row['qid']; $row['cached'] = is_file(esp_cache_dir() . '/card-' . sha1($row['qid']) . '.json'); $rows[] = $row; } }
    return ['ok' => true, 'rows' => $rows, 'offline' => !empty($r['offline']), 'message' => (string) ($r['message'] ?? ''), 'no_net' => esp_no_net()];
}

/* ═════════════════════ la fiche ═════════════════════ */

function esp_amount(array $v): array
{
    $n = static fn($x) => $x === null ? null : (float) $x;
    $unit = preg_match('#/(Q\d+)$#', (string) ($v['unit'] ?? ''), $m) ? $m[1] : '';
    return ['v' => $n($v['amount'] ?? null), 'lo' => $n($v['lowerBound'] ?? null), 'hi' => $n($v['upperBound'] ?? null), 'unit' => ESP_UNITS[$unit] ?? ($unit === '' || $unit === '1' ? '' : '?')];
}
/** une image Commons : sa vignette gardée, son auteur, sa licence — null si la licence n'est pas libre (CC0, PD, CC BY, CC BY-SA) */
function esp_photo(array $pg, string $role = 'photo'): ?array
{
    $ii = $pg['imageinfo'][0] ?? null; if (!is_array($ii)) { return null; }
    $md = $ii['extmetadata'] ?? []; $v = static fn($k) => (string) ($md[$k]['value'] ?? '');
    $code = strtolower(trim($v('License')));
    if ($code === '' || !preg_match(ESP_FREE_LIC, $code) || preg_match('/-(nc|nd)\b/', $code)) { return null; }
    if (!preg_match('#^image/(jpeg|png|gif|webp|svg\+xml|tiff)$#', (string) ($ii['mime'] ?? ''))) { return null; }
    $title = (string) preg_replace('/^(File|Fichier):/', '', (string) ($pg['title'] ?? ''));
    $thumb = (string) ($ii['thumburl'] ?? '');
    if (!preg_match('#^https://(upload|thumb)\.wikimedia\.org/#', $thumb)) { return null; }
    $lic = esp_text($v('LicenseShortName'), 60) ?: strtoupper($code);
    return ['title' => $title, 'thumb' => $thumb, 'page' => 'https://commons.wikimedia.org/wiki/File:' . rawurlencode(str_replace(' ', '_', $title)),
        'author' => esp_text($v('Artist'), 160) ?: esp_text($v('Credit'), 160) ?: i18n_t('auteur non indiqué'), 'licence' => $lic,
        'licence_url' => preg_match('#^https?://#', $v('LicenseUrl')) ? $v('LicenseUrl') : ($code === 'pd' ? '' : 'https://creativecommons.org/licenses/'),
        'desc' => esp_text($v('ImageDescription'), 200), 'role' => $role, 'w' => (int) ($ii['thumbwidth'] ?? 0), 'h' => (int) ($ii['thumbheight'] ?? 0), 'file' => ''];
}
/** la vignette gardée dans le cache (nom sûr) : vide si elle n'a pas pu venir */
function esp_keep_thumb(string $qid, array $ph): string
{
    $ext = preg_match('/\.(png|gif|webp)$/i', parse_url($ph['thumb'], PHP_URL_PATH) ?: '', $m) ? strtolower($m[1]) : 'jpg';
    $name = strtolower($qid) . '-' . substr(sha1($ph['title']), 0, 12) . '.' . $ext;
    $f = esp_cache_dir(true) . '/img/' . $name;
    if (is_file($f) && filesize($f) > 0) { return $name; }
    try { $bin = esp_http('img-' . $name, $ph['thumb'], 'image/*', 3_000_000); } catch (Throwable $e) { return ''; }
    if (strlen($bin) < 8) { return ''; }
    @file_put_contents($f, $bin, LOCK_EX);
    return $name;
}
function esp_commons_pages(string $step, array $q): array
{
    $j = esp_json($step, 'https://commons.wikimedia.org/w/api.php?' . http_build_query($q + ['prop' => 'imageinfo', 'iiprop' => 'url|extmetadata|mime', 'iiurlwidth' => 480,
        'iiextmetadatafilter' => 'Artist|Credit|LicenseShortName|LicenseUrl|License|ImageDescription', 'format' => 'json', 'formatversion' => '2']));
    $pages = $j['query']['pages'] ?? [];
    usort($pages, static fn($a, $b) => ((int) ($a['index'] ?? 0)) <=> ((int) ($b['index'] ?? 0)));
    return $pages;
}

function esp_card(array $q): array
{
    $qid = esp_qid($q['qid'] ?? '');
    if ($qid === '') { throw new LcndaBadInput('Espèce inconnue.'); }
    $kind = esp_kind($q['kind'] ?? '');
    $r = esp_cached('card', $qid, static fn() => esp_build_card($qid), !empty($q['fresh']) && $q['fresh'] !== '0');
    if (!empty($r['card'])) { esp_index_put($r['card']); $r['card'] = esp_with_pack($r['card']); }
    elseif (($min = esp_min_card($qid, $kind)) !== null) {
        // sans Internet (ou en mode consultation), pas encore gardée : la fiche courte du catalogue, et le pack s'il est là
        // (« ok » reste faux : la vraie fiche n'est pas là ; « fallback » est ce qu'on peut montrer quand même)
        $r['fallback'] = esp_with_pack($min);
    }
    foreach (['card', 'fallback'] as $k) { if (!empty($r[$k]) && ($c = esp_catalog_entry($qid))) { $r[$k]['catalog'] = ['cat' => (string) $c['cat'], 'kind' => $c['kind'], 'sorte' => (string) ($c['sorte'] ?? '')]
        + (!empty($c['monde']) ? ['g' => (string) $c['g'], 'esp' => (string) $c['esp'], 'pays' => $c['pays'] ?? []] : []); } }
    return $r + ['no_net' => esp_no_net()];
}

function esp_build_card(string $qid): array
{
    $e = esp_wd(esp_step('wd-entity', $qid), ['action' => 'wbgetentities', 'ids' => $qid, 'props' => 'labels|descriptions|aliases|claims|sitelinks', 'languages' => 'fr|en|la', 'sitefilter' => 'frwiki']);
    $it = $e['entities'][$qid] ?? null;
    if (!is_array($it) || isset($it['missing'])) { throw new LcndaBadInput('Espèce introuvable sur Wikidata.'); }
    $c = $it['claims'] ?? [];
    $la = (string) (esp_claim($c, 'P225') ?? '');
    // les éléments cités (rang, statut UICN, nature, usages, parent) : leurs noms en une seule demande
    $refs = [];
    foreach (['P105', 'P141', 'P31', 'P279', 'P366', 'P171'] as $p) { foreach (esp_claims($c, $p) as $s) { $id = esp_qid($s['mainsnak']['datavalue']['value']['id'] ?? ''); if ($id) { $refs[$id] = true; } } }
    foreach (ESP_FACTS as $p => $_) { foreach (esp_claims($c, $p) as $s) { foreach ($s['qualifiers']['P21'] ?? [] as $qq) { $id = esp_qid($qq['datavalue']['value']['id'] ?? ''); if ($id) { $refs[$id] = true; } } } }
    $labels = [];
    if ($refs) {
        $l = esp_wd(esp_step('wd-labels', $qid), ['action' => 'wbgetentities', 'ids' => implode('|', array_slice(array_keys($refs), 0, 50)), 'props' => 'labels', 'languages' => 'fr|en']);
        foreach ($l['entities'] ?? [] as $id => $x) { $labels[$id] = (string) ($x['labels']['fr']['value'] ?? $x['labels']['en']['value'] ?? $id); }
    }
    $lab = static fn($s) => $labels[(string) ($s['mainsnak']['datavalue']['value']['id'] ?? '')] ?? '';
    // noms
    $fr = (string) ($it['labels']['fr']['value'] ?? '');
    $other = array_map(static fn($a) => (string) $a['value'], $it['aliases']['fr'] ?? []);
    foreach (esp_claims($c, 'P1843') as $s) { $v = $s['mainsnak']['datavalue']['value']; if (in_array($v['language'] ?? '', ['fr'], true)) { $other[] = (string) $v['text']; } }
    $other = array_values(array_unique(array_filter($other, static fn($x) => $x !== '' && esp_fold($x) !== esp_fold($fr) && esp_fold($x) !== esp_fold($la))));
    $names = ['fr' => $fr, 'la' => $la, 'en' => (string) ($it['labels']['en']['value'] ?? ''), 'other' => array_slice($other, 0, 20)];
    // faits mesurés (Wikidata)
    $facts = [];
    foreach (ESP_FACTS as $p => $label) {
        foreach (array_slice(esp_claims($c, $p), 0, 4) as $s) {
            $a = esp_amount($s['mainsnak']['datavalue']['value']); if ($a['v'] === null) { continue; }
            $sex = ''; foreach ($s['qualifiers']['P21'] ?? [] as $qq) { $sex = $labels[(string) ($qq['datavalue']['value']['id'] ?? '')] ?? ''; }
            $facts[] = ['p' => $p, 'label' => $label, 'sex' => $sex] + $a;
        }
    }
    // nature, domestication, usages
    $kinds = array_values(array_unique(array_filter(array_map($lab, array_merge(esp_claims($c, 'P31'), esp_claims($c, 'P279'))), static fn($x) => $x !== '' && !preg_match('/^(taxon|Q\d+)$/i', $x))));
    $domestic = false;
    foreach (array_merge(esp_claims($c, 'P31'), esp_claims($c, 'P279')) as $s) { if (in_array((string) ($s['mainsnak']['datavalue']['value']['id'] ?? ''), ESP_DOMESTIC, true)) { $domestic = true; } }
    $uses = array_values(array_unique(array_filter(array_map($lab, esp_claims($c, 'P366')))));
    $status = ($s = esp_claims($c, 'P141')) ? ['label' => $lab($s[0]), 'qid' => (string) $s[0]['mainsnak']['datavalue']['value']['id']] : null;
    $iucnId = (string) (esp_claim($c, 'P627') ?? '');
    $rank = ($s = esp_claims($c, 'P105')) ? $lab($s[0]) : '';
    $parent = ($s = esp_claims($c, 'P171')) ? ['qid' => (string) $s[0]['mainsnak']['datavalue']['value']['id'], 'label' => $lab($s[0])] : null;
    // classification : GBIF Backbone (CC BY 4.0)
    $gbifKey = preg_match('/^\d{1,10}$/', (string) (esp_claim($c, 'P846') ?? '')) ? (int) esp_claim($c, 'P846') : 0;
    $classif = []; $kingdom = ''; $partial = [];
    try {
        if (!$gbifKey && $la !== '') {
            $m = esp_json(esp_step('gbif-match', $la), 'https://api.gbif.org/v1/species/match?' . http_build_query(['name' => $la, 'strict' => 'true']));
            if (in_array($m['matchType'] ?? '', ['EXACT', 'FUZZY'], true) && (int) ($m['confidence'] ?? 0) >= 90) { $gbifKey = (int) ($m['usageKey'] ?? 0); }
        }
        if ($gbifKey) {
            $g = esp_json(esp_step('gbif-species', (string) $gbifKey), 'https://api.gbif.org/v1/species/' . $gbifKey);
            foreach (['kingdom' => 'Règne', 'phylum' => 'Embranchement', 'class' => 'Classe', 'order' => 'Ordre', 'family' => 'Famille', 'genus' => 'Genre'] as $k => $l) {
                if (!empty($g[$k])) { $classif[] = ['rank' => $l, 'name' => mb_substr((string) $g[$k], 0, 80), 'key' => (int) ($g[$k . 'Key'] ?? 0)]; }
            }
            $kingdom = (string) ($g['kingdom'] ?? '');
            if ((int) ($g['nubKey'] ?? $gbifKey) > 0) { $gbifKey = (int) ($g['nubKey'] ?? $gbifKey); }
        }
    } catch (Throwable $e) { $partial[] = 'GBIF'; } // sans GBIF : la fiche reste
    // description : Wikidata (CC0) ; début de l'article Wikipédia (CC BY-SA 4.0)
    $desc = (string) ($it['descriptions']['fr']['value'] ?? $it['descriptions']['en']['value'] ?? '');
    $wpTitle = (string) ($it['sitelinks']['frwiki']['title'] ?? '');
    $wp = null;
    if ($wpTitle !== '') {
        try {
            $w = esp_json(esp_step('wp-extract', $qid), 'https://fr.wikipedia.org/w/api.php?' . http_build_query(['action' => 'query', 'prop' => 'extracts', 'exintro' => 1, 'explaintext' => 1, 'exsentences' => 5, 'titles' => $wpTitle, 'format' => 'json', 'formatversion' => '2']));
            $txt = trim((string) ($w['query']['pages'][0]['extract'] ?? ''));
            $wp = ['title' => $wpTitle, 'url' => 'https://fr.wikipedia.org/wiki/' . rawurlencode(str_replace(' ', '_', $wpTitle)), 'text' => mb_substr((string) preg_replace('/\n{2,}/', "\n", $txt), 0, 1600)];
        } catch (Throwable $e) { $partial[] = 'Wikipédia'; $wp = ['title' => $wpTitle, 'url' => 'https://fr.wikipedia.org/wiki/' . rawurlencode(str_replace(' ', '_', $wpTitle)), 'text' => '']; }
    }
    // images : P18 (jusqu'à 3), fichiers qui « dépeignent » l'espèce (P180), carte de répartition (P181) — licence libre seulement
    $photos = []; $range = []; $refused = 0;
    $p18 = array_slice(array_map(static fn($s) => (string) $s['mainsnak']['datavalue']['value'], esp_claims($c, 'P18')), 0, 3);
    $p181 = array_slice(array_map(static fn($s) => (string) $s['mainsnak']['datavalue']['value'], esp_claims($c, 'P181')), 0, 2);
    try {
        $titles = array_map(static fn($f) => 'File:' . $f, array_merge($p18, $p181));
        if ($titles) {
            foreach (esp_commons_pages(esp_step('commons-files', $qid), ['action' => 'query', 'titles' => implode('|', $titles)]) as $pg) {
                $t = (string) preg_replace('/^(File|Fichier):/', '', (string) ($pg['title'] ?? ''));
                $isRange = in_array(str_replace('_', ' ', $t), array_map(static fn($x) => str_replace('_', ' ', $x), $p181), true);
                $ph = esp_photo($pg, $isRange ? 'range' : 'photo');
                if (!$ph) { $refused++; continue; }
                if ($isRange) { $range[] = $ph; } else { $photos[] = $ph; }
            }
        }
        foreach (esp_commons_pages(esp_step('commons-depicts', $qid), ['action' => 'query', 'generator' => 'search', 'gsrsearch' => 'haswbstatement:P180=' . $qid . ' filetype:bitmap', 'gsrnamespace' => 6, 'gsrlimit' => 14]) as $pg) {
            if (count($photos) >= 8) { break; }
            $ph = esp_photo($pg); if (!$ph) { $refused++; continue; }
            if (!in_array($ph['title'], array_column($photos, 'title'), true)) { $photos[] = $ph; }
        }
    } catch (Throwable $e) { $partial[] = 'Wikimedia Commons'; } // sans Commons : pas d'images
    foreach ($photos as &$ph) { $ph['file'] = esp_keep_thumb($qid, $ph); } unset($ph);
    foreach ($range as &$ph) { $ph['file'] = esp_keep_thumb($qid, $ph); } unset($ph);
    if (array_filter(array_merge($photos, $range), static fn($ph) => $ph['file'] === '')) { $partial[] = i18n_t('vignettes'); } // affichées depuis Commons en attendant
    $inat = (string) (esp_claim($c, 'P3151') ?? '');
    $links = array_values(array_filter([
        ['label' => 'Wikidata', 'url' => 'https://www.wikidata.org/wiki/' . $qid],
        $wp ? ['label' => 'Wikipédia', 'url' => $wp['url']] : null,
        $gbifKey ? ['label' => 'GBIF', 'url' => 'https://www.gbif.org/species/' . $gbifKey] : null,
        preg_match('/^\d{1,10}$/', $inat) ? ['label' => 'iNaturalist', 'url' => 'https://www.inaturalist.org/taxa/' . $inat] : null,
        preg_match('/^\d{1,10}$/', $iucnId) ? ['label' => 'Liste rouge UICN', 'url' => 'https://www.iucnredlist.org/species/' . $iucnId] : null,
        ($cat = (string) (esp_claim($c, 'P373') ?? '')) !== '' ? ['label' => 'Commons', 'url' => 'https://commons.wikimedia.org/wiki/Category:' . rawurlencode(str_replace(' ', '_', $cat))] : null,
    ]));
    $card = ['qid' => $qid, 'names' => $names, 'desc' => mb_substr($desc, 0, 300), 'rank' => $rank, 'parent' => $parent, 'kingdom' => $kingdom, 'animal' => $kingdom === '' ? null : $kingdom === 'Animalia',
        'classification' => $classif, 'gbif_key' => $gbifKey, 'facts' => $facts, 'status' => $status, 'iucn_id' => $iucnId, 'domestic' => $domestic, 'kinds' => array_slice($kinds, 0, 8), 'uses' => array_slice($uses, 0, 8),
        'partial' => $partial, 'wikipedia' => $wp, 'photos' => $photos, 'range' => $range, 'refused' => $refused, 'links' => $links, 'sources' => ESP_SOURCES];
    return ['ok' => true, 'card' => $card] + ($partial ? ['partial' => true] : []);
}

/* ═════════════════════ la carte : observations GBIF (CC0 et CC BY 4.0 seulement) ═════════════════════ */

function esp_map(array $q): array
{
    $qid = esp_qid($q['qid'] ?? '');
    $key = (int) ($q['gbif'] ?? 0);
    // le pack installé : ses observations (CC0 et CC BY 4.0, déjà relues à la fabrication), sans rien demander
    if ($qid !== '' && ($p = esp_pack_row($qid)) && !empty($p['occ'])) { return $p['occ'] + ['cached' => true, 'from_pack' => true, 'source' => ESP_SOURCES['gbif'], 'no_net' => esp_no_net()]; }
    if ($qid !== '' && !$key) {
        $f = esp_cache_dir() . '/card-' . sha1($qid) . '.json';
        $j = is_file($f) ? json_decode((string) file_get_contents($f), true) : null;
        $key = (int) ($j['data']['card']['gbif_key'] ?? 0);
    }
    if ($key <= 0 || $key > 99_999_999_999) { return ['ok' => false, 'nokey' => true, 'message' => i18n_t('Pas d’observations connues pour cette espèce.')]; }
    $r = esp_cached('map', (string) $key, static function () use ($key) {
        $qs = http_build_query(['taxonKey' => $key, 'hasCoordinate' => 'true', 'hasGeospatialIssue' => 'false', 'occurrenceStatus' => 'PRESENT', 'limit' => 300, 'facet' => 'country', 'facetLimit' => 250]) . '&license=CC0_1_0&license=CC_BY_4_0';
        $j = esp_json(esp_step('gbif-occ', (string) $key), 'https://api.gbif.org/v1/occurrence/search?' . $qs);
        $cells = []; $lic = []; $datasets = [];
        foreach ($j['results'] ?? [] as $o) {
            $l = strtolower((string) ($o['license'] ?? ''));
            $code = str_contains($l, 'publicdomain/zero') ? 'CC0 1.0' : (preg_match('#licenses/by/4\.0#', $l) ? 'CC BY 4.0' : '');
            if ($code === '') { continue; } // relu sur chaque observation : rien d'autre que CC0 et CC BY
            if (!is_numeric($o['decimalLatitude'] ?? null) || !is_numeric($o['decimalLongitude'] ?? null)) { continue; }
            $la = round((float) $o['decimalLatitude']); $lo = round((float) $o['decimalLongitude']);
            $k = $la . '|' . $lo; $cells[$k] = ($cells[$k] ?? 0) + 1; $lic[$code] = ($lic[$code] ?? 0) + 1;
            if (!empty($o['datasetKey'])) { $datasets[(string) $o['datasetKey']] = true; }
        }
        $points = [];
        foreach ($cells as $k => $n) { [$la, $lo] = array_map('floatval', explode('|', $k)); $points[] = ['lat' => $la, 'lon' => $lo, 'n' => $n]; }
        $countries = [];
        foreach ($j['facets'][0]['counts'] ?? [] as $f) { if (preg_match('/^[A-Z]{2}$/', (string) ($f['name'] ?? ''))) { $countries[] = [(string) $f['name'], (int) $f['count']]; } }
        return ['ok' => true, 'points' => $points, 'total' => (int) ($j['count'] ?? 0), 'shown' => array_sum($cells), 'countries' => array_slice($countries, 0, 250), 'licences' => $lic, 'datasets' => count($datasets),
            'url' => 'https://www.gbif.org/occurrence/search?' . http_build_query(['taxon_key' => $key, 'has_coordinate' => 'true', 'occurrence_status' => 'present']) . '&license=CC0_1_0&license=CC_BY_4_0',
            'date' => date_ici('Y-m-d')];
    });
    return $r + ['source' => ESP_SOURCES['gbif'], 'no_net' => esp_no_net()];
}

/** GET esp_img : une vignette gardée (jamais un autre fichier) */
function esp_img(array $q): never
{
    $n = (string) ($q['f'] ?? '');
    if (!preg_match('/^q\d{1,12}-[a-f0-9]{12}\.(jpg|png|gif|webp)$/', $n) || !is_file($f = esp_cache_dir() . '/img/' . $n)) { http_response_code(404); header('Content-Type: text/plain'); echo 'Image absente.'; exit; }
    $mime = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'gif' => 'image/gif', 'webp' => 'image/webp'][pathinfo($n, PATHINFO_EXTENSION)];
    header('Content-Type: ' . $mime); header('X-Content-Type-Options: nosniff'); header('Cache-Control: private, max-age=86400'); header('Content-Length: ' . filesize($f));
    readfile($f); exit;
}

function esp_about(): array
{
    $ix = esp_index(); $n = 0; $bytes = 0;
    foreach (glob(esp_cache_dir() . '/img/*') ?: [] as $f) { $n++; $bytes += (int) filesize($f); }
    return ['ok' => true, 'sources' => ESP_SOURCES, 'species' => count($ix), 'images' => $n, 'bytes' => $bytes, 'no_net' => esp_no_net(), 'packs' => esp_pack_info(),
        'inaturalist' => i18n_t('iNaturalist : seulement un lien vers la page de l’espèce (rien n’est demandé à son API).')];
}

/* ═════════════════════ l'espèce d'un animal de la base ═════════════════════ */

function esp_pet_set(PDO $pdo, array $d): array
{
    $id = (int) ($d['pet_id'] ?? 0);
    $qid = esp_qid($d['qid'] ?? '');
    $label = mb_substr(trim((string) (is_scalar($d['label'] ?? null) ? $d['label'] : '')), 0, 200);
    if ($qid === '') { $label = ''; }
    $s = $pdo->prepare('SELECT data_json FROM pets WHERE id=?'); $s->execute([$id]);
    $raw = $s->fetchColumn();
    if ($raw === false) { throw new LcndaBadInput('Animal introuvable.'); }
    $data = json_decode((string) $raw, true) ?: [];
    $before = ['qid' => (string) ($data['taxon_qid'] ?? ''), 'label' => (string) ($data['taxon_label'] ?? '')];
    $data['taxon_qid'] = $qid; $data['taxon_label'] = $label;
    $pdo->prepare('UPDATE pets SET data_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([json_encode($data, JSON_UNESCAPED_UNICODE), $id]);
    if (function_exists('log_change')) { log_change($pdo, 'meta', 0, 'update', $qid !== '' ? 'Espèce d’un animal : ' . ($label ?: $qid) : 'Espèce d’un animal retirée'); }
    return ['ok' => true, 'pet_id' => $id, 'qid' => $qid, 'label' => $label, 'before' => $before];
}

function esp_api_get(PDO $pdo, string $action, array $q): array
{
    return match ($action) {
        'esp_search' => esp_search($q),
        'esp_card' => esp_card($q),
        'esp_map' => esp_map($q),
        'esp_cached' => esp_cached_list($q),
        'esp_about' => esp_about(),
        'esp_catalog' => esp_catalog($q),
        'esp_pack_info' => ['ok' => true, 'packs' => esp_pack_info(), 'no_net' => esp_no_net()],
        'esp_plants' => esp_plants($pdo, $q),
        default => throw new LcndaBadInput('Action inconnue.'),
    };
}
