<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur
/* LCNDA — 🔎 Enquête photo : le serveur des « 6 aides de plus » (assets/js/heritage-enquete-photo-plus10.js).
 * Chargé par lib/enquete_photo.php ; ops préfixées p10_ (GET ep&op=p10_…), lecture seule. Rien ne part sur Internet.
 *  🔤 p10_names     : les noms connus de l'app qui pourraient coller à des lettres lues avec des « ? » : lieux de la base,
 *                     communes (historique officiel de l'INSEE livré avec l'app, data/reference/frontieres), rues (adresses des
 *                     événements et des recensements), noms de famille. Un premier tri ici ; le classement fin dans
 *                     app-enquete-photo-core10.js (fuzzyRank). En consultation : ni adresse ni nom d'une personne vivante ou
 *                     confidentielle, ni recensement de moins de cent ans.
 *  🏷 p10_placename : un nom de commune ou de lieu lu sur la photo → les périodes où il a existé : communes de l'INSEE (depuis
 *                     1943 : créations, fusions, changements de nom), anciens noms notés sur les lieux (place_former_names),
 *                     lieux anciens GOV s'ils sont installés (fichier à part, sur cet ordinateur).
 * Essai : tests/test-enquete-photo-plus10.js.
 */

function ep10_dispatch_get(PDO $pdo, string $op): array
{
    return match ($op) {
        'p10_names' => ep10_names($pdo, $_GET),
        'p10_placename' => ep10_placename($pdo, $_GET),
        default => throw new LcndaBadInput('Opération inconnue.'),
    };
}

/** même pliage que foldName (app-enquete-photo-core10.js) : minuscules, sans accents, « St » → saint, rien que lettres, chiffres, ? et * */
function ep10_fold(string $s): string
{
    $s = mb_strtolower($s, 'UTF-8');
    if (class_exists('Normalizer')) { $s = (string) preg_replace('/\p{Mn}+/u', '', (string) Normalizer::normalize($s, Normalizer::FORM_D)); }
    else { $s = strtr($s, ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'á' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'í' => 'i', 'ô' => 'o', 'ö' => 'o', 'ó' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ú' => 'u', 'ç' => 'c', 'ñ' => 'n', 'ÿ' => 'y']); }
    $s = strtr($s, ['œ' => 'oe', 'æ' => 'ae', 'ß' => 'ss']);
    $s = (string) preg_replace('/\bste\b\.?/', 'sainte', $s);
    $s = (string) preg_replace('/\bst\b\.?/', 'saint', $s);
    return (string) preg_replace('/[^a-z0-9?*]+/', '', $s);
}

/** distance motif (? = une lettre, * = des lettres) ↔ nom, sans les lettres qui se ressemblent (le tri fin est fait à l'écran) */
function ep10_dist(string $p, string $s): int
{
    $n = strlen($s); $prev = range(0, $n);
    for ($i = 1, $m = strlen($p); $i <= $m; $i++) {
        $c = $p[$i - 1]; $cur = [$c === '*' ? $prev[0] : $prev[0] + 1];
        for ($j = 1; $j <= $n; $j++) {
            if ($c === '*') { $cur[$j] = min($prev[$j], $cur[$j - 1]); continue; }
            $cur[$j] = min($prev[$j - 1] + (($c === '?' || $c === $s[$j - 1]) ? 0 : 1), $prev[$j] + 1, $cur[$j - 1] + 1);
        }
        $prev = $cur;
    }
    return $prev[$n];
}

/** le nom de la rue d'une adresse : sans le numéro ni la commune (« 12 bis, rue des Lilas, Paris » → « rue des Lilas ») */
function ep10_street(string $addr): string
{
    $a = (string) preg_replace('/^\s*\d{1,4}\s*(bis|ter|quater|[a-d])?\b[\s,]*/iu', '', trim($addr));
    foreach (explode(',', $a) as $part) { $part = trim($part); if (preg_match('/\p{L}{3}/u', $part) && !preg_match('/^\d{5}\b/', $part)) { return mb_substr($part, 0, 120); } }
    return '';
}

/** 🔤 des lettres lues (« S?INT-G?RM??N ») → les noms de l'app proches, par sorte (au plus 150 par sorte) */
function ep10_names(PDO $pdo, array $g): array
{
    $raw = ep_text($g['pattern'] ?? '', 80); $p = ep10_fold($raw); $known = strlen(str_replace(['?', '*'], '', $p));
    if ($known < 2) { throw new LcndaBadInput(i18n_t('Écris au moins deux lettres lisibles.')); }
    $kiosk = ep_kiosk(); $star = str_contains($p, '*'); $len = strlen($p); $max = max(1, intdiv($known, 3)) * 2; $now = (int) date_ici('Y');
    $pools = ['lieu' => [], 'commune' => [], 'rue' => [], 'nom' => []]; $hidden = 0;
    $try = static function (string $kind, string $name, string $extra = '', int $n = 1) use (&$pools, $p, $star, $len, $max): void {
        $name = trim($name); if ($name === '') { return; }
        $f = ep10_fold($name); if ($f === '' || (!$star && abs(strlen($f) - $len) > $max)) { return; }
        $key = $f . '|' . $extra;
        if (isset($pools[$kind][$key])) { $pools[$kind][$key]['n'] += $n; return; }
        $d = ep10_dist($p, $f); if ($d > $max) { return; }
        $pools[$kind][$key] = ['kind' => $kind, 'name' => $name, 'extra' => $extra, 'n' => $n, 'd' => $d];
    };
    foreach ($pdo->query("SELECT name, COALESCE(admin2_code,'') AS dep, COALESCE(country,'') AS country FROM places WHERE TRIM(COALESCE(name,'')) <> '' LIMIT 20000") as $r) {
        $try('lieu', (string) $r['name'], trim((string) $r['dep'] . ' ' . (string) $r['country']));
    }
    require_once __DIR__ . '/commune_histoire.php';
    $idx = function_exists('ch_index') ? ch_index() : null;
    if ($idx) {
        foreach ($idx['rows'] as $code => $rows) {
            foreach ($rows as $r) { $y1 = substr((string) $r[0], 0, 4); $y2 = substr((string) $r[1], 0, 4);
                $try('commune', (string) $r[2], ch_dep((string) $code) . ' · ' . ($y1 <= '1943' ? '' : $y1) . '–' . $y2); }
        }
    }
    // les rues : adresses des événements (d'une personne visible) et des recensements
    $evs = $pdo->query("SELECT e.address, e.person_id, e.year FROM events e WHERE TRIM(COALESCE(e.address,'')) <> '' LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC);
    $pp = $kiosk ? ep_persons($pdo, array_column($evs, 'person_id')) : [];
    foreach ($evs as $r) {
        if ($kiosk) { $pid = (int) $r['person_id']; if (!$pid || !isset($pp[$pid]) || $pp[$pid]['private']) { $hidden++; continue; } }
        $try('rue', ep10_street((string) $r['address']));
    }
    foreach ($pdo->query("SELECT address, year FROM census_records WHERE TRIM(COALESCE(address,'')) <> '' LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if ($kiosk && ($r['year'] === null || $now - (int) $r['year'] < 100)) { $hidden++; continue; }
        $try('rue', ep10_street((string) $r['address']));
    }
    $sql = "SELECT last_name, COUNT(*) AS n FROM persons WHERE TRIM(COALESCE(last_name,'')) <> ''" . ($kiosk ? " AND COALESCE(is_private,0)=0 AND COALESCE(living_status,'') <> 'living'" : '') . ' GROUP BY last_name LIMIT 50000';
    foreach ($pdo->query($sql) as $r) { $try('nom', mb_strtoupper((string) $r['last_name']), '', (int) $r['n']); }
    $out = []; $cut = false;
    foreach ($pools as $list) {
        $list = array_values($list); usort($list, static fn($a, $b) => [$a['d'], -$a['n'], $a['name']] <=> [$b['d'], -$b['n'], $b['name']]);
        if (count($list) > 150) { $cut = true; $list = array_slice($list, 0, 150); }
        foreach ($list as $x) { unset($x['d']); $out[] = $x; }
    }
    return ['pattern' => $raw, 'pools' => $out, 'truncated' => $cut, 'communes' => (bool) $idx, 'hidden' => $hidden, 'kiosk' => $kiosk];
}

/** « 1350 – 1945 » dans l'origine d'un ancien nom (Wikidata, 🔎 Un nom → le lieu) → [1350, 1945] */
function ep10_origin_years(string $o): array
{
    return preg_match('/\b(\d{3,4})\s*[–-]\s*(\d{3,4})?\b/u', $o, $m) ? [(int) $m[1], isset($m[2]) && $m[2] !== '' ? (int) $m[2] : null] : [null, null];
}

/** 🏷 un nom lu sur la photo → quand il a existé (INSEE, anciens noms des lieux, GOV) */
function ep10_placename(PDO $pdo, array $g): array
{
    $name = ep_text($g['name'] ?? '', 120); $f = ep10_fold($name);
    if (strlen($f) < 2) { throw new LcndaBadInput(i18n_t('Écris le nom lu sur la photo.')); }
    require_once __DIR__ . '/commune_histoire.php';
    $insee = []; $idx = function_exists('ch_index') ? ch_index() : null;
    if ($idx) {
        $codes = $idx['names'][ch_fold($name)] ?? [];
        foreach (array_slice($codes, 0, 30) as $code) {
            [$nc, $nn] = ch_now($idx, (string) $code);
            foreach ($idx['rows'][$code] ?? [] as $r) {
                if (ep10_fold((string) $r[2]) !== $f) { continue; }
                $from = $r[0] > '1943-01-01' ? (int) substr($r[0], 0, 4) : null; $to = $r[1] !== '' ? (int) substr($r[1], 0, 4) : null;
                $mod = []; foreach ($r[1] !== '' ? ($idx['out'][$code][$r[1]] ?? []) : [] as $o) { $mod[] = ['mod' => (int) $o[0], 'name' => (string) $o[2]]; }
                $insee[] = ['code' => (string) $code, 'dep' => ch_dep((string) $code), 'name' => (string) $r[2], 'from' => $from, 'to' => $to, 'start' => (string) $r[0], 'end' => (string) $r[1],
                    'now' => $nn, 'now_code' => $nc, 'after' => array_slice($mod, 0, 4)];
            }
        }
    }
    // les anciens noms notés sur les lieux de la base, et les lieux qui portent aujourd'hui ce nom (avec leurs anciens noms)
    $former = []; $places = [];
    $hasTable = (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name='place_former_names'")->fetchColumn();
    if ($hasTable) {
        foreach ($pdo->query('SELECT f.place_id, f.name, f.year, f.origin, p.name AS place FROM place_former_names f JOIN places p ON p.id=f.place_id LIMIT 20000')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if (ep10_fold((string) $r['name']) !== $f) { continue; }
            [$a, $b] = ep10_origin_years((string) $r['origin']);
            $former[] = ['place_id' => (int) $r['place_id'], 'place' => (string) $r['place'], 'name' => (string) $r['name'], 'year' => (int) $r['year'] ?: null, 'origin' => ep_text($r['origin'], 200), 'from' => $a, 'to' => $b];
        }
    }
    $fn = $hasTable ? $pdo->prepare('SELECT name, year, origin FROM place_former_names WHERE place_id=? ORDER BY year, id LIMIT 20') : null;
    foreach ($pdo->query("SELECT id, name, COALESCE(admin2_code,'') AS dep FROM places WHERE TRIM(COALESCE(name,'')) <> '' LIMIT 20000")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (ep10_fold((string) $r['name']) !== $f) { continue; }
        $olds = []; if ($fn) { $fn->execute([(int) $r['id']]); foreach ($fn->fetchAll(PDO::FETCH_ASSOC) as $o) { [$a, $b] = ep10_origin_years((string) $o['origin']); $olds[] = ['name' => (string) $o['name'], 'year' => (int) $o['year'] ?: null, 'to' => $b]; } }
        $places[] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'dep' => (string) $r['dep'], 'former' => $olds];
        if (count($places) >= 20) { break; }
    }
    // GOV, s'il est installé (fichier à part, sur cet ordinateur)
    $gov = ['installed' => false, 'items' => []];
    try {
        if (is_file(__DIR__ . '/gov.php')) { require_once __DIR__ . '/gov.php'; }
        $G = function_exists('gov_pdo') ? gov_pdo() : null;
        if ($G) {
            $gov['installed'] = true; $s = $G->prepare('SELECT obj, name, lang, y1, y2, yr FROM name WHERE fold=? LIMIT 60'); $s->execute([gov_fold($name)]);
            foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
                $o = gov_obj_by_id($G, (int) $r['obj']); if (!$o) { continue; }
                $gov['items'][] = ['name' => (string) $r['name'], 'lang' => GOV_LANGS[$r['lang']] ?? (string) $r['lang'], 'from' => $r['y1'] !== null ? (int) $r['y1'] : null, 'to' => $r['y2'] !== null ? (int) $r['y2'] : null,
                    'attested' => $r['yr'] !== null ? (int) $r['yr'] : null, 'today' => gov_name_at($G, (int) $r['obj'], (int) date_ici('Y'), ['fra', 'deu']), 'url' => GOV_ITEM_URL . rawurlencode((string) $o['gov'])];
                if (count($gov['items']) >= 20) { break; }
            }
        }
    } catch (Throwable $_) { $gov = ['installed' => false, 'items' => []]; }
    return ['name' => $name, 'insee' => $insee, 'insee_installed' => (bool) $idx, 'insee_url' => defined('CH_SOURCE_URL') ? CH_SOURCE_URL : '', 'former' => $former, 'places' => $places, 'gov' => $gov];
}
