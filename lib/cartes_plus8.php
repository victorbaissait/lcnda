<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes en plus, vague 8 : les données des six cartes de Graphiques → Cartes (assets/js/heritage-diagram-cartes-plus8.js).
 *
 *   GET cartes_plus8&what=precision  🎯 chaque lieu de la famille et la précision de ce qu'on en sait (coordonnées, commune, département,
 *                                       région, pays, rien) ; les événements sans lieu comptés à part
 *   GET cartes_plus8&what=names      🔤 les groupes de noms et les noms les plus portés (pour choisir)
 *   GET cartes_plus8&what=variants   🔤 où chaque forme d'un nom apparaît (groupe de noms, même nom écrit pareil, variantes notées,
 *                                       et, si on le demande, les noms qui se prononcent pareil)
 *   GET cartes_plus8&what=archives   🏛 pour chaque commune de la famille : registres en ligne (pack « Registres en ligne » s'il est
 *                                       installé), Archives départementales, archives municipales, FranceArchives ; sinon « inconnu »
 *   GET cartes_plus8&what=media      🖼 les photos et documents posés à leur lieu (le lieu du média, sinon celui de l'événement, de la
 *                                       personne, de la famille ou du recensement reliés), avec une petite vignette
 *   GET cartes_plus8&what=zones      🧊 les événements situés (pour les compter par zone)
 *   GET cartes_plus8&what=flows      ✨ d'où à où (comme ➰ Flux regroupés)
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle ; un média où
 * figure (relié, repéré, portrait) un vivant ou une fiche confidentielle n'est jamais montré. Rien de nouveau en base. Aucun appel
 * en ligne : les adresses des sites d'archives sont seulement données en lien. Essais : tests/test-diagramme-cartes-plus8.js.
 */

require_once __DIR__ . '/cartes_plus4.php';

const CP8_LEVELS = ['exact', 'commune', 'dep', 'region', 'country', 'none'];
const CP8_THUMBS = 160;       // vignettes au plus dans une réponse
const CP8_THUMB_PX = 72;      // côté de la vignette
const CP8_THUMB_BYTES = 9000; // une vignette plus lourde n'est pas gardée

function cp8_fold(string $s): string
{
    $s = mb_strtolower(trim($s));
    $t = class_exists('Normalizer') ? (string) Normalizer::normalize($s, Normalizer::FORM_D) : $s;
    return trim((string) preg_replace('/[^a-z0-9]+/', ' ', (string) preg_replace('/\p{Mn}+/u', '', $t)));
}

/** une adresse sûre : http ou https seulement, sinon '' */
function cp8_url(string $u): string
{
    $u = trim($u);
    return preg_match('#^https?://[^\s"\'<>]+$#i', $u) ? mb_substr($u, 0, 400) : '';
}

/** les événements des fiches montrables : [événement, [personnes], lieu ou null, année, balise] ; un événement de couple seulement
 *  si les deux partenaires se montrent */
function cp8_events(PDO $pdo, ?array $only, int $max = 60000): array
{
    $hidden = cp_hidden($pdo); $fam = []; $out = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($pdo->query('SELECT e.id, e.person_id, e.family_id, e.place_id, e.year, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id') as $r) {
        $who = $r['person_id'] !== null ? [(int) $r['person_id']] : ($fam[(int) $r['family_id']] ?? []);
        if (!$who || array_filter($who, static fn($p) => isset($hidden[$p]))) { continue; }
        if ($only !== null && !array_filter($who, static fn($p) => isset($only[$p]))) { continue; }
        $out[] = [(int) $r['id'], $who, $r['place_id'] !== null ? (int) $r['place_id'] : null, $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null, (string) $r['tag']];
        if (count($out) >= $max) { break; }
    }
    return $out;
}

/** 🎯 la précision d'un lieu, d'après ce que la table des lieux en sait */
function cp8_level(array $p): string
{
    $lat = $p['latitude'] ?? null; $lon = $p['longitude'] ?? null;
    if (is_numeric($lat) && is_numeric($lon) && abs((float) $lat) <= 90 && abs((float) $lon) <= 180 && !((float) $lat == 0.0 && (float) $lon == 0.0)) { return 'exact'; }
    $name = cp8_fold((string) ($p['name'] ?? '')); $county = cp8_fold((string) ($p['county'] ?? '')); $state = cp8_fold((string) ($p['state'] ?? '')); $country = cp8_fold((string) ($p['country'] ?? ''));
    if (preg_match('/^\d[\dAB]\d{3}$/', (string) ($p['admin4_code'] ?? ''))) { return 'commune'; }
    if ($name !== '' && !in_array($name, array_filter([$county, $state, $country]), true)) { return 'commune'; }
    if ($county !== '' || trim((string) ($p['admin2_code'] ?? '')) !== '') { return 'dep'; }
    if ($state !== '') { return 'region'; }
    if ($country !== '') { return 'country'; }
    return 'none';
}

/** 🎯 [lieu, niveau, événements, personnes, nom, département, région, pays, n° du département, INSEE] ; comptes par niveau */
function cp8_precision(PDO $pdo, array $q): array
{
    $ev = cp8_events($pdo, cp4_only($pdo, $q));
    $by = []; $noPlace = 0;
    foreach ($ev as [, $who, $pl]) {
        if ($pl === null) { $noPlace++; continue; }
        $x = &$by[$pl]; $x ??= [0, []]; $x[0]++; foreach ($who as $p) { $x[1][$p] = true; } unset($x);
    }
    $rows = []; $places = ['exact' => 0, 'commune' => 0, 'dep' => 0, 'region' => 0, 'country' => 0, 'none' => 0]; $events = $places; $events['none'] = $noPlace;
    foreach (array_chunk(array_keys($by), 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, county, state, country, admin2_code, admin4_code, latitude, longitude FROM places WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $p) {
            $id = (int) $p['id']; $lvl = cp8_level($p);
            $dep = (string) ($p['admin2_code'] ?: (preg_match('/^(\d[\dAB])\d{3}$/', (string) $p['admin4_code'], $m) ? $m[1] : ''));
            $rows[] = [$id, $lvl, $by[$id][0], count($by[$id][1]), mb_substr(trim((string) $p['name']), 0, 100), mb_substr(trim((string) $p['county']), 0, 60), mb_substr(trim((string) $p['state']), 0, 60),
                mb_substr(trim((string) $p['country']), 0, 60), mb_substr($dep, 0, 3), preg_match('/^\d[\dAB]\d{3}$/', (string) $p['admin4_code']) ? (string) $p['admin4_code'] : ''];
            $places[$lvl]++; $events[$lvl] += $by[$id][0];
        }
    }
    usort($rows, static fn($a, $b) => $b[2] <=> $a[2] ?: $a[0] <=> $b[0]);
    $rows = array_slice($rows, 0, 4000);
    $ids = array_column(array_filter($rows, static fn($r) => in_array($r[1], ['exact', 'commune'], true)), 0);
    return ['rows' => $rows, 'places' => cp_places($pdo, $ids), 'counts' => ['places' => $places, 'events' => $events], 'no_place' => $noPlace];
}

/** 🔤 les groupes de noms et les noms les plus portés (fiches montrables) */
function cp8_names(PDO $pdo): array
{
    $hidden = cp_hidden($pdo); $groups = []; $names = [];
    $gname = [];
    try { foreach ($pdo->query('SELECT id, name FROM surname_groups') as $g) { $gname[(int) $g['id']] = mb_substr(trim((string) $g['name']), 0, 80); } } catch (Throwable $_) {}
    foreach ($pdo->query("SELECT id, last_name, surname_group_id FROM persons WHERE trim(COALESCE(last_name,''))<>''") as $p) {
        if (isset($hidden[(int) $p['id']])) { continue; }
        $g = (int) $p['surname_group_id']; if ($g && isset($gname[$g])) { $groups[$g] = ($groups[$g] ?? 0) + 1; }
        $k = cp8_fold((string) $p['last_name']); $names[$k] ??= ['name' => mb_substr(trim((string) $p['last_name']), 0, 80), 'n' => 0]; $names[$k]['n']++;
    }
    $gl = []; foreach ($groups as $id => $n) { $gl[] = ['id' => $id, 'name' => $gname[$id], 'n' => $n]; }
    usort($gl, static fn($a, $b) => fold_cmp((string) $a['name'], (string) $b['name']));
    $nl = array_values($names); usort($nl, static fn($a, $b) => $b['n'] <=> $a['n'] ?: strcmp($a['name'], $b['name']));
    return ['groups' => array_slice($gl, 0, 400), 'names' => array_slice($nl, 0, 60)];
}

/** une clé phonétique (celle de la recherche : lib/recherche_fr.php), sinon le nom replié */
function cp8_phon(string $s): string
{
    static $ok = null;
    if ($ok === null) { if (!function_exists('rfr_phon') && is_file(__DIR__ . '/recherche_fr.php')) { try { require_once __DIR__ . '/recherche_fr.php'; } catch (Throwable $_) {} } $ok = function_exists('rfr_phon'); }
    return $ok ? rfr_phon($s) : str_replace(' ', '', cp8_fold($s));
}

/** 🔤 les personnes du nom choisi (même groupe, même nom, variantes notées, et en option même son) et leurs formes du nom */
function cp8_variant_people(PDO $pdo, array $q): array
{
    $gid = cp2_int($q, 'group', 0, 0, PHP_INT_MAX);
    $name = is_scalar($q['name'] ?? null) ? mb_substr(trim((string) $q['name']), 0, 80) : '';
    $phon = ($q['phon'] ?? '') === '1';
    if (!$gid && $name === '') { throw new RuntimeException(i18n_t('Choisis un groupe de noms ou écris un nom.')); }
    $hidden = cp_hidden($pdo); $last = []; $group = [];
    foreach ($pdo->query('SELECT id, last_name, surname_group_id FROM persons') as $p) { $last[(int) $p['id']] = trim((string) $p['last_name']); $group[(int) $p['id']] = (int) $p['surname_group_id']; }
    $variants = [];
    foreach ($pdo->query("SELECT person_id, last_name, from_year, to_year, date_text FROM name_variants WHERE COALESCE(type,'')<>'misread' AND trim(COALESCE(last_name,''))<>'' ORDER BY person_id, position, id") as $v) {
        $y1 = $v['from_year'] !== null ? (int) $v['from_year'] : (preg_match('/\b(\d{3,4})\b/', (string) $v['date_text'], $m) ? (int) $m[1] : null);
        $variants[(int) $v['person_id']][] = [mb_substr(trim((string) $v['last_name']), 0, 80), $y1, $v['to_year'] !== null ? (int) $v['to_year'] : null];
    }
    $want = []; $keys = [];
    if ($name !== '') { $keys[cp8_fold($name)] = true; }
    if ($gid) { foreach ($group as $pid => $g) { if ($g === $gid) { $want[$pid] = true; if ($last[$pid] !== '') { $keys[cp8_fold($last[$pid])] = true; } } } }
    else {
        foreach ($last as $pid => $l) { if ($l !== '' && isset($keys[cp8_fold($l)])) { $want[$pid] = true; if ($group[$pid]) { $gid = $group[$pid]; } } }
        foreach ($variants as $pid => $vs) { foreach ($vs as [$f]) { if (isset($keys[cp8_fold($f)])) { $want[$pid] = true; } } }
        if ($gid) { foreach ($group as $pid => $g) { if ($g === $gid) { $want[$pid] = true; } } }
    }
    if ($phon) {
        $ph = []; foreach (array_keys($keys) as $k) { $ph[cp8_phon($k)] = true; } foreach (array_keys($want) as $pid) { if ($last[$pid] !== '') { $ph[cp8_phon($last[$pid])] = true; } }
        unset($ph['']);
        foreach ($last as $pid => $l) { if ($l !== '' && isset($ph[cp8_phon($l)])) { $want[$pid] = true; } }
    }
    $people = [];
    foreach (array_keys($want) as $pid) { if (!isset($hidden[$pid]) && isset($last[$pid])) { $people[$pid] = ['last' => $last[$pid], 'v' => $variants[$pid] ?? []]; } }
    $gname = '';
    if ($gid) { try { $s = $pdo->prepare('SELECT name FROM surname_groups WHERE id=?'); $s->execute([$gid]); $gname = (string) ($s->fetchColumn() ?: ''); } catch (Throwable $_) {} }
    return [$people, $gname ?: $name];
}

/** la forme du nom portée une année : la variante notée qui couvre l'année, sinon le nom de la fiche */
function cp8_form_at(array $person, ?int $y): string
{
    if ($y !== null) { foreach ($person['v'] as [$f, $a, $b]) { if ($a !== null && $y >= $a && $y <= ($b ?? $a)) { return $f; } } }
    return $person['last'] !== '' ? $person['last'] : ($person['v'][0][0] ?? '');
}

/** 🔤 [personne, lieu, année, forme, balise] */
function cp8_variants(PDO $pdo, array $q): array
{
    [$people, $label] = cp8_variant_people($pdo, $q);
    $only = cp4_only($pdo, $q); if ($only !== null) { $people = array_intersect_key($people, $only); }
    $rows = [];
    if ($people) {
        foreach (cp8_events($pdo, null) as [, $who, $pl, $y, $tag]) {
            if ($pl === null) { continue; }
            foreach ($who as $pid) { if (isset($people[$pid])) { $f = cp8_form_at($people[$pid], $y); if ($f !== '') { $rows[] = [$pid, $pl, $y, $f, $tag]; } } }
            if (count($rows) >= 40000) { break; }
        }
    }
    $places = cp_places($pdo, array_column($rows, 1));
    return ['rows' => $rows, 'name' => $label, 'persons' => count($people), 'places' => $places, 'people' => cp_people($pdo, array_column($rows, 0)), 'unplaced' => cp2_unplaced($pdo, array_column($rows, 1), $places)];
}

/** un pack « tn-… » installé (Réglages → 🗂 Données, lib/sources_n1.php) → {meta, rows} ; null s'il n'est pas là */
function cp8_pack(string $key): ?array
{
    static $memo = [];
    if (array_key_exists($key, $memo)) { return $memo[$key]; }
    if (!preg_match('/^[a-z-]{2,20}$/', $key) || !defined('SHARED_DATA_DIR')) { return $memo[$key] = null; }
    $f = SHARED_DATA_DIR . '/telech-n/tn-' . $key . '.json.gz';
    if (!is_file($f) || filesize($f) > 64 * 1024 * 1024) { return $memo[$key] = null; }
    $raw = (string) file_get_contents($f);
    $txt = str_starts_with($raw, "\x1f\x8b") ? @gzdecode($raw, 512 * 1024 * 1024) : $raw;
    $d = is_string($txt) ? json_decode($txt, true) : null;
    if (!is_array($d) || ($d['kind'] ?? '') !== 'tn-' . $key || !is_array($d['rows'] ?? null)) { return $memo[$key] = null; }
    $fields = is_array($d['fields'] ?? null) ? $d['fields'] : [];
    $rows = array_map(static fn($r) => is_array($r) && array_is_list($r) && $fields ? array_combine($fields, array_pad(array_slice($r, 0, count($fields)), count($fields), null)) : (array) $r, $d['rows']);
    return $memo[$key] = ['meta' => $d, 'rows' => $rows];
}

/** des années [[de, à]…] → en plages qui se suivent, triées */
function cp8_spans(array $list): array
{
    usort($list, static fn($a, $b) => $a[0] <=> $b[0]); $out = [];
    foreach ($list as [$a, $b]) { $b = max($a, $b); $n = count($out); if ($n && $a <= $out[$n - 1][1] + 1) { $out[$n - 1][1] = max($out[$n - 1][1], $b); } else { $out[] = [$a, $b]; } }
    return $out;
}

/** 🏛 l'état des registres d'une commune d'après le pack : online | partial | offline | unknown, les années en ligne, les années manquantes */
function cp8_register_state(array $rows): array
{
    if (!$rows) { return ['unknown', [], []]; }
    $on = []; $off = [];
    foreach ($rows as $r) {
        $a = is_numeric($r['from'] ?? null) ? (int) $r['from'] : null; if ($a === null) { continue; }
        $b = is_numeric($r['to'] ?? null) ? (int) $r['to'] : $a;
        if (($r['online'] ?? null) === 1 || ($r['online'] ?? null) === '1' || ($r['online'] ?? null) === true) { $on[] = [$a, $b]; } elseif (($r['online'] ?? null) !== null) { $off[] = [$a, $b]; }
    }
    $on = cp8_spans($on); $off = cp8_spans($off);
    if (!$on && !$off) { return ['unknown', [], []]; }
    // les années manquantes : celles « pas en ligne », et les trous entre les années en ligne
    $miss = $off; for ($i = 1; $i < count($on); $i++) { if ($on[$i][0] > $on[$i - 1][1] + 1) { $miss[] = [$on[$i - 1][1] + 1, $on[$i][0] - 1]; } }
    $miss = cp8_spans($miss);
    // une année « pas en ligne » couverte ailleurs par une autre série en ligne ne manque pas vraiment : retirée
    $miss = array_values(array_filter(array_map(static function ($m) use ($on) { foreach ($on as $o) { if ($o[0] <= $m[0] && $o[1] >= $m[1]) { return null; } } return $m; }, $miss)));
    $state = !$on ? 'offline' : (!$miss ? 'online' : 'partial');
    return [$state, $on, $miss];
}

/** 🏛 les communes de la famille et leurs archives */
function cp8_archives(PDO $pdo, array $q): array
{
    $ev = cp8_events($pdo, cp4_only($pdo, $q));
    $by = []; foreach ($ev as [, , $pl]) { if ($pl !== null) { $by[$pl] = ($by[$pl] ?? 0) + 1; } }
    $reg = cp8_pack('registres'); $deps = array_map('strval', (array) ($reg['meta']['deps'] ?? []));
    $regBy = []; foreach ($reg['rows'] ?? [] as $r) { $regBy[strtoupper((string) ($r['insee'] ?? ''))][] = $r; }
    $regName = []; foreach ($reg['rows'] ?? [] as $r) { $regName[(string) ($r['dep'] ?? '') . '|' . cp8_fold((string) ($r['commune'] ?? ''))][] = $r; }
    $lieux = []; foreach (cp8_pack('lieux')['rows'] ?? [] as $r) { if (preg_match('/^\d+$/', (string) ($r['id'] ?? ''))) { $lieux[strtoupper((string) ($r['insee'] ?? ''))] = (string) $r['id']; } }
    // les services d'archives : les miens d'abord (🏛 Services d'archives), puis la liste des Archives départementales de l'app
    $mineAd = []; $mineAm = [];
    try {
        foreach ($pdo->query("SELECT name, kind, dept_code, city, website_url, search_url FROM archive_services WHERE kind IN ('ad','am')") as $s) {
            $url = cp8_url((string) $s['search_url']) ?: cp8_url((string) $s['website_url']);
            if ($s['kind'] === 'ad' && trim((string) $s['dept_code']) !== '') { $mineAd[strtoupper(trim((string) $s['dept_code']))] ??= [mb_substr((string) $s['name'], 0, 120), $url]; }
            if ($s['kind'] === 'am' && trim((string) $s['city']) !== '') { $mineAm[cp8_fold((string) $s['city'])] ??= [mb_substr((string) $s['name'], 0, 120), $url]; }
        }
    } catch (Throwable $_) {} // pas encore de services d'archives
    $seed = []; if (function_exists('departmental_archives_seed')) { foreach (departmental_archives_seed() as $s) { $seed[strtoupper((string) $s['code'])] = [(string) $s['service'], cp8_url((string) $s['search_url'])]; } }
    $rows = []; $counts = ['online' => 0, 'partial' => 0, 'offline' => 0, 'unknown' => 0];
    foreach (array_chunk(array_keys($by), 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, county, country, admin2_code, admin4_code FROM places WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $p) {
            $id = (int) $p['id']; $ins = strtoupper((string) $p['admin4_code']); $ins = preg_match('/^\d[\dAB]\d{3}$/', $ins) ? $ins : '';
            $dep = strtoupper((string) ($p['admin2_code'] ?: ($ins ? (str_starts_with($ins, '97') ? substr($ins, 0, 3) : substr($ins, 0, 2)) : '')));
            $country = cp8_fold((string) $p['country']); $fr = $ins !== '' || $dep !== '' || $country === '' || $country === 'france';
            $name = mb_substr(trim((string) $p['name']), 0, 100);
            [$state, $on, $miss] = ['unknown', [], []]; $src = '';
            if ($fr && $dep !== '' && in_array($dep, $deps, true)) {
                $mine = $ins !== '' ? ($regBy[$ins] ?? []) : ($regName[$dep . '|' . cp8_fold($name)] ?? []);
                if ($mine) { [$state, $on, $miss] = cp8_register_state($mine); $src = 'registres'; } // une commune absente de la liste : on ne sait pas (rien n'est inventé)
            }
            $ad = $fr && $dep !== '' ? ($mineAd[$dep] ?? $seed[$dep] ?? null) : null;
            $am = $fr ? ($mineAm[cp8_fold($name)] ?? null) : null;
            $fa = $fr ? ($ins !== '' && isset($lieux[$ins]) ? 'https://francearchives.gouv.fr/fr/location/' . $lieux[$ins] : ($name !== '' ? 'https://francearchives.gouv.fr/fr/search?q=' . rawurlencode($name) : '')) : '';
            $rows[] = ['id' => $id, 'n' => $by[$id], 'name' => $name, 'insee' => $ins, 'dep' => mb_substr($dep, 0, 3), 'county' => mb_substr(trim((string) $p['county']), 0, 60), 'country' => mb_substr(trim((string) $p['country']), 0, 60),
                'status' => $state, 'online' => $on, 'missing' => $miss, 'src' => $src,
                'ad' => $ad ? ['name' => mb_substr($ad[0], 0, 120), 'url' => $ad[1]] : null, 'am' => $am ? ['name' => $am[0], 'url' => $am[1]] : null, 'fa' => $fa, 'fa_exact' => $ins !== '' && isset($lieux[$ins])];
            $counts[$state]++;
        }
    }
    usort($rows, static fn($a, $b) => $b['n'] <=> $a['n'] ?: $a['id'] <=> $b['id']);
    $rows = array_slice($rows, 0, 3000);
    return ['rows' => $rows, 'counts' => $counts, 'pack' => ['registres' => $reg !== null, 'deps' => $deps, 'lieux' => $lieux !== []], 'places' => cp_places($pdo, array_column($rows, 'id'))];
}

/** 🖼 les médias où figure un vivant ou une fiche confidentielle (reliés à sa fiche, à son événement, à sa famille, repérés, portrait) */
function cp8_media_hidden(PDO $pdo, array $hidden): array
{
    if (!$hidden) { return []; }
    $out = []; $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    foreach ($pdo->query("SELECT ml.media_id, ml.entity_type, ml.entity_id, e.person_id AS ev_person, e.family_id AS ev_family FROM media_links ml LEFT JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id") as $l) {
        $t = (string) $l['entity_type']; $eid = (int) $l['entity_id']; $who = [];
        if ($t === 'person') { $who[] = $eid; } elseif ($t === 'event') { $who[] = (int) $l['ev_person']; foreach ($fam[(int) $l['ev_family']] ?? [] as $x) { $who[] = $x; } } elseif ($t === 'family') { foreach ($fam[$eid] ?? [] as $x) { $who[] = $x; } }
        foreach ($who as $pid) { if ($pid && isset($hidden[$pid])) { $out[(int) $l['media_id']] = true; break; } }
    }
    try { foreach ($pdo->query('SELECT media_id, person_id FROM media_tags WHERE person_id IS NOT NULL') as $t) { if (isset($hidden[(int) $t['person_id']])) { $out[(int) $t['media_id']] = true; } } } catch (Throwable $_) {}
    foreach ($pdo->query('SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL') as $p) { if (isset($hidden[(int) $p['id']])) { $out[(int) $p['portrait_media_id']] = true; } }
    return $out;
}

/** 🖼 la sorte d'un média : photo, acte, carte postale, document */
function cp8_media_kind(array $m): string
{
    $t = cp8_fold((string) $m['media_type'] . ' ' . (string) ($m['media_subject_type'] ?? '')); $title = cp8_fold((string) $m['title'] . ' ' . (string) $m['document_title']);
    if ((string) ($m['postcard_group'] ?? '') !== '' || str_contains($t, 'postcard') || str_contains($title, 'carte postale')) { return 'postcard'; }
    if (preg_match('/\b(acte|act|record|registre|certificate|etat civil)\b/', $t . ' ' . $title)) { return 'act'; }
    if (preg_match('/\b(document|pdf|letter|lettre|text|table)\b/', $t) || preg_match('/\.(pdf|txt|docx?|xlsx|ods|csv)$/i', (string) $m['filename'])) { return 'doc'; } // 📊 un tableur : un document, jamais une photo
    return 'photo';
}

/** 🖼 une vignette en data: (JPEG, 72 px) d'une image de l'app ; '' sinon (rien ne sort de l'ordinateur) */
function cp8_thumb(array $m): string
{
    if (!function_exists('imagecreatefromstring') || !defined('MEDIA_DIR')) { return ''; }
    foreach ([(string) $m['thumbnail'], (string) $m['filename']] as $f) {
        $name = basename($f); if ($name === '' || !preg_match('/\.(jpe?g|png|gif|webp)$/i', $name)) { continue; }
        $path = MEDIA_DIR . '/' . $name; if (!is_file($path) || filesize($path) > 25 * 1024 * 1024) { continue; }
        $info = @getimagesize($path); if (!is_array($info) || (int) $info[0] * (int) $info[1] > 40000000) { continue; }
        $im = @imagecreatefromstring((string) file_get_contents($path)); if (!$im) { continue; }
        $w = imagesx($im); $h = imagesy($im); $k = min(1, CP8_THUMB_PX / max($w, $h, 1));
        $t = imagecreatetruecolor(max(1, (int) round($w * $k)), max(1, (int) round($h * $k)));
        imagefill($t, 0, 0, imagecolorallocate($t, 255, 255, 255));
        imagecopyresampled($t, $im, 0, 0, 0, 0, imagesx($t), imagesy($t), $w, $h);
        ob_start(); imagejpeg($t, null, 70); $bytes = (string) ob_get_clean();
        imagedestroy($t); imagedestroy($im);
        if ($bytes !== '' && strlen($bytes) <= CP8_THUMB_BYTES) { return 'data:image/jpeg;base64,' . base64_encode($bytes); }
    }
    return '';
}

/** 🖼 [média, lieu, d'où vient le lieu, sorte, année, titre, fichier, type, vignette] */
function cp8_media(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $priv = cp8_media_hidden($pdo, $hidden); $only = cp4_only($pdo, $q);
    $cols = array_flip(array_column($pdo->query('PRAGMA table_info(media)')->fetchAll(PDO::FETCH_ASSOC), 'name'));
    $kinds = array_values(array_intersect(array_filter(explode(',', is_scalar($q['kinds'] ?? null) ? (string) $q['kinds'] : '')), ['photo', 'act', 'postcard', 'doc']));
    // le lieu de chaque fiche (naissance, sinon le premier événement situé) et de chaque famille (mariage)
    $pPlace = []; $fPlace = []; $evPlace = []; $evWho = []; $fam = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($pdo->query("SELECT e.id, e.person_id, e.family_id, e.place_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id ORDER BY (t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR')) DESC, e.year IS NULL, e.year, e.id") as $e) {
        $pl = $e['place_id'] !== null ? (int) $e['place_id'] : null; $eid = (int) $e['id'];
        $evPlace[$eid] = $pl; $evWho[$eid] = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        if ($pl === null) { continue; }
        if ($e['person_id'] !== null) { $pPlace[(int) $e['person_id']] ??= $pl; } elseif ($e['family_id'] !== null) { $fPlace[(int) $e['family_id']] ??= $pl; }
    }
    $census = []; try { foreach ($pdo->query('SELECT id, place_id FROM census_records WHERE place_id IS NOT NULL') as $c) { $census[(int) $c['id']] = (int) $c['place_id']; } } catch (Throwable $_) {}
    $links = [];
    foreach ($pdo->query('SELECT media_id, entity_type, entity_id FROM media_links ORDER BY position, id') as $l) { $links[(int) $l['media_id']][] = [(string) $l['entity_type'], (int) $l['entity_id']]; }
    $sel = 'id, title, document_title, media_type, filename, thumbnail, date_text' . (isset($cols['place_id']) ? ', place_id' : ', NULL AS place_id') . (isset($cols['postcard_group']) ? ', postcard_group' : ", '' AS postcard_group") . (isset($cols['media_subject_type']) ? ', media_subject_type' : ", '' AS media_subject_type");
    $rows = []; $skipped = 0; $noPlace = 0;
    foreach ($pdo->query("SELECT $sel FROM media ORDER BY id") as $m) {
        $mid = (int) $m['id'];
        if (isset($priv[$mid])) { $skipped++; continue; }
        $who = []; $place = $m['place_id'] !== null && (int) $m['place_id'] > 0 ? (int) $m['place_id'] : null; $from = $place ? 'media' : '';
        foreach ($links[$mid] ?? [] as [$t, $id]) {
            $w = match ($t) { 'person' => [$id], 'family' => $fam[$id] ?? [], 'event' => $evWho[$id] ?? [], default => [] }; array_push($who, ...$w);
            if ($place) { continue; }
            $pl = match ($t) { 'event' => $evPlace[$id] ?? null, 'person' => $pPlace[$id] ?? null, 'family' => $fPlace[$id] ?? null, 'census' => $census[$id] ?? null, default => null };
            if ($pl) { $place = $pl; $from = $t; }
        }
        if ($only !== null && (!$who || !array_filter($who, static fn($p) => isset($only[$p])))) { continue; }
        if (!$place) { $noPlace++; continue; }
        $kind = cp8_media_kind($m); if ($kinds && !in_array($kind, $kinds, true)) { continue; }
        $y = preg_match('/\b(1[0-9]\d\d|20\d\d)\b/', (string) $m['date_text'], $mm) ? (int) $mm[1] : null;
        $rows[] = [$mid, $place, $from, $kind, $y, mb_substr(trim((string) ($m['title'] ?: $m['document_title'] ?: basename((string) $m['filename']))), 0, 120), mb_substr(basename((string) $m['filename']), 0, 200), mb_substr((string) $m['media_type'], 0, 30), ''];
        if (count($rows) >= 5000) { break; }
    }
    $places = cp_places($pdo, array_column($rows, 1));
    // les vignettes : d'abord les médias des lieux qui ont le moins de médias (chaque lieu en a au moins une), dans la limite
    $per = []; foreach ($rows as $i => $r) { if (isset($places[$r[1]])) { $per[$r[1]][] = $i; } }
    $order = [];
    for ($k = 0; count($order) < CP8_THUMBS; $k++) {
        $added = false;
        foreach ($per as $list) { if (isset($list[$k])) { $order[] = $list[$k]; $added = true; if (count($order) >= CP8_THUMBS) { break 2; } } }
        if (!$added) { break; }
    }
    $byId = []; foreach ($pdo->query('SELECT id, filename, thumbnail FROM media WHERE id IN (' . (implode(',', array_map(static fn($i) => (int) $rows[$i][0], $order)) ?: '0') . ')') as $m) { $byId[(int) $m['id']] = $m; }
    foreach ($order as $i) { $m = $byId[$rows[$i][0]] ?? null; if ($m) { $rows[$i][8] = cp8_thumb($m); } }
    return ['rows' => $rows, 'places' => $places, 'hidden_media' => $skipped, 'no_place' => $noPlace, 'unplaced' => cp2_unplaced($pdo, array_column($rows, 1), $places)];
}

/** 🧊 les événements situés : [personne, lieu, année, balise] (comptés par zone dans le navigateur) */
function cp8_zones(PDO $pdo, array $q): array
{
    $ev = cp2_pick($q, 'ev', ['all', 'births', 'deaths', 'marriages', 'residences'], 'all');
    $rows = cp4_ev($pdo, $ev, cp4_only($pdo, $q));
    $by = []; foreach ($rows as [$pid, $pl]) { $x = &$by[$pl]; $x ??= [$pl, 0, []]; $x[1]++; $x[2][$pid] = true; unset($x); }
    $out = array_map(static fn($x) => [$x[0], $x[1], count($x[2])], array_values($by));
    usort($out, static fn($a, $b) => $b[1] <=> $a[1]);
    $places = cp_places($pdo, array_column($out, 0));
    return ['rows' => array_slice($out, 0, 6000), 'places' => $places, 'unplaced' => cp2_unplaced($pdo, array_column($out, 0), $places)];
}

/** le point d'entrée : api.php?action=cartes_plus8 */
function cp8_data(PDO $pdo, array $q): array
{
    if (function_exists('cp_crit_request')) { cp_crit_request($q); } // « ＋ Ajouter un critère » (dg_rules) : les autres personnes écartées comme des fiches cachées
    return match ((string) ($q['what'] ?? '')) {
        'precision' => cp8_precision($pdo, $q),
        'names' => cp8_names($pdo),
        'variants' => cp8_variants($pdo, $q),
        'archives' => cp8_archives($pdo, $q),
        'media' => cp8_media($pdo, $q),
        'zones' => cp8_zones($pdo, $q),
        'flows' => cp4_flows($pdo, $q),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
