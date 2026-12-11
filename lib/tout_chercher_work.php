<?php
declare(strict_types=1);

/**
 * LCNDA — 🔎 Tout chercher : les critères du lot « work » (onglets Documents, Militaire, Biens, ADN, Contexte, Mon travail, Qualité).
 * Inclus par lib/tout_chercher.php ; branché par des lignes d'une ligne (tcw_bar_keys, tcw_apply_field, tcw_clean_f, tcw_f_label, tcw_prepare).
 * Chaque critère lit des données qui existent déjà dans l'app (rien d'inventé) :
 *  · pages:          media_pages (les pages d'un même document ; une image seule = 1 page ; un PDF n'est pas compté)
 *  · durée:          media.duration_seconds (mesurée par l'écran à la lecture du son ou de la vidéo), en minutes
 *  · avec:doublon-image  image_prints.sha1 : le même fichier en double (sauf les paires dites « pas un doublon »)
 *  · classe:  régiment:  avec:blessé   persons.military_data (fiche matricule) + poilu_units / poilu_events (parcours du poilu)
 *  · avec:testament  dot:   succession_acts / succession_people / succession_goods (+ succ_cases.testament) ; montants en euros
 *                    d'aujourd'hui par le même calcul que « Combien ça vaut ? » (assets/js/app-autrefois-engine.js : worth)
 *  · avec:adn  cm:  haplogroupe:   dna_kits / dna_matches
 *  · liturgie:carême|avent  avec:même-jour  météo:pluie…   la date exacte des événements (cal_parse_date), Pâques calculée ;
 *                    assets/data/l8c-dates.json.gz (Wikidata, CC0) + « Histoire » de l'app ; lib/meteo.php (packs installés)
 *  · état-enquête:  avec:tâche  avec:épinglé  avec:vu-récemment  importé:  saisi-par:  avec:pistes  avec:acte-manquant  avec:fin-de-ligne
 *  · avec:incohérence  avec:doublon  avec:homonyme  avec:à-vérifier  avec:hypothèse  avec:à-relire  rempli:
 * En consultation (kiosque) : le travail, l'ADN, les doutes et les successions ne servent pas (critères ignorés, lignes cachées).
 */

/** avec:… → le critère (clé du serveur, la même que l'étiquette « f:… » de la page) */
const TCW_AVEC = ['doublon-image' => 'dupimg', 'doublon-d-image' => 'dupimg', 'blesse' => 'blesse', 'blessure' => 'blesse', 'testament' => 'testament', 'adn' => 'adn', 'teste-adn' => 'adn',
    'meme-jour' => 'memejour', 'tache' => 'tache', 'taches' => 'tache', 'epingle' => 'epingle', 'vu-recemment' => 'vu', 'pistes' => 'pistes', 'piste' => 'pistes',
    'acte-manquant' => 'actemanquant', 'fin-de-ligne' => 'findeligne', 'incoherence' => 'incoh', 'doublon' => 'doublon', 'doublon-possible' => 'doublon', 'homonyme' => 'homonyme',
    'a-verifier' => 'averifier', 'hypothese' => 'hypothese', 'a-relire' => 'arelire'];
const TCW_FLAGS = ['dupimg', 'blesse', 'testament', 'adn', 'memejour', 'tache', 'epingle', 'vu', 'pistes', 'actemanquant', 'findeligne', 'incoh', 'doublon', 'homonyme', 'averifier', 'hypothese', 'arelire'];
const TCW_RANGE = ['pages', 'duree', 'classe', 'dot', 'cm', 'rempli'];
const TCW_TEXT = ['regiment', 'haplogroupe', 'importe', 'saisipar'];
const TCW_ENUM = ['etatenquete' => ['open', 'paused', 'closed'], 'liturgie' => ['careme', 'avent'], 'meteo' => ['pluie', 'neige', 'gel', 'chaleur', 'sec']];
/** ignorés en consultation : le travail de recherche, l'ADN, les doutes, les successions */
const TCW_KIOSK_OFF = ['dot', 'testament', 'adn', 'cm', 'haplogroupe', 'etatenquete', 'tache', 'epingle', 'vu', 'importe', 'saisipar', 'pistes', 'actemanquant', 'findeligne',
    'incoh', 'doublon', 'averifier', 'hypothese', 'arelire'];
const TCW_METEO_MAX = 600; // événements regardés au plus pour la météo (chacun est gardé en cache par lib/meteo.php)

/** les clés écrites dans la barre (repliées : sans accents, en minuscules) → la clé */
function tcw_bar_keys(): array
{
    return ['pages' => 'pages', 'duree' => 'duree', 'classe' => 'classe', 'regiment' => 'regiment', 'dot' => 'dot', 'montant' => 'dot', 'cm' => 'cm',
        'haplogroupe' => 'haplogroupe', 'haplo' => 'haplogroupe', 'etat-enquete' => 'etatenquete', 'etatenquete' => 'etatenquete', 'importe' => 'importe',
        'saisi-par' => 'saisipar', 'saisipar' => 'saisipar', 'liturgie' => 'liturgie', 'meteo' => 'meteo', 'rempli' => 'rempli'];
}

/** un « clé:valeur » de la barre → $o['f'] ; true : c'était l'un des miens */
function tcw_apply_field(array &$o, string $k, string $v, string $fv): bool
{
    if ($k === 'avec') { if (!isset(TCW_AVEC[$fv])) { return false; } $o['f'][TCW_AVEC[$fv]] = 1; return true; }
    if (in_array($k, TCW_TEXT, true)) { if ($v !== '') { $o['f'][$k] = mb_substr($v, 0, 80); } return true; }
    if (in_array($k, TCW_RANGE, true)) {
        $vv = (string) preg_replace('/\s*(%|cm|min|mn|minutes?|pages?|€|euros?)$/u', '', $fv);
        if (($r = tc_range($vv)) !== null) { $o['f'][$k] = $k === 'rempli' && $r[0] !== null && $r[1] === $r[0] ? [$r[0], null] : $r; }
        return true;
    }
    $maps = ['etatenquete' => ['en-cours' => 'open', 'ouverte' => 'open', 'ouvert' => 'open', 'open' => 'open', 'en-pause' => 'paused', 'pause' => 'paused', 'paused' => 'paused',
            'terminee' => 'closed', 'termine' => 'closed', 'fermee' => 'closed', 'close' => 'closed', 'closed' => 'closed'],
        'liturgie' => ['careme' => 'careme', 'avent' => 'avent'],
        'meteo' => ['pluie' => 'pluie', 'pluvieux' => 'pluie', 'neige' => 'neige', 'gel' => 'gel', 'froid' => 'gel', 'chaleur' => 'chaleur', 'chaud' => 'chaleur', 'canicule' => 'chaleur', 'sec' => 'sec']];
    if (isset($maps[$k])) { if (isset($maps[$k][$fv])) { $o['f'][$k] = $maps[$k][$fv]; } return true; }
    return false;
}

/** les miens, nettoyés (ajoutés à tc_clean_f) ; « vuids » : les fiches vues récemment, envoyées par la page (jamais un critère à elles seules) */
function tcw_clean_f(array $f): array
{
    $out = [];
    if (isset($f['vuids']) && is_array($f['vuids'])) { tcw_seen(array_slice(array_values(array_filter(array_map('intval', $f['vuids']))), 0, 60)); }
    foreach (TCW_FLAGS as $k) { if (!empty($f[$k])) { $out[$k] = 1; } }
    foreach (TCW_TEXT as $k) { if (isset($f[$k]) && is_string($f[$k]) && trim($f[$k]) !== '') { $out[$k] = mb_substr(trim($f[$k]), 0, 80); } }
    foreach (TCW_RANGE as $k) {
        if (!is_array($f[$k] ?? null)) { continue; }
        $a = is_numeric($f[$k][0] ?? null) ? (int) $f[$k][0] : null; $b = is_numeric($f[$k][1] ?? null) ? (int) $f[$k][1] : null;
        if ($a !== null && $b !== null && $a > $b) { [$a, $b] = [$b, $a]; }
        if ($a !== null || $b !== null) { $out[$k] = [$a, $b]; }
    }
    foreach (TCW_ENUM as $k => $ok) { if (in_array($f[$k] ?? null, $ok, true)) { $out[$k] = $f[$k]; } }
    if (tc_kiosk()) { $out = array_diff_key($out, array_flip(TCW_KIOSK_OFF)); }
    return $out;
}

/** les fiches vues récemment (envoyées par la page avec la recherche) */
function tcw_seen(?array $set = null): array
{
    static $ids = [];
    if ($set !== null) { $ids = $set; }
    return $ids;
}

/** les mots de l'étiquette ; null : pas l'un des miens */
function tcw_f_label(string $k, $v): ?string
{
    $rng = static function ($r, string $unit = '') { [$a, $b] = $r; $u = $unit !== '' ? ' ' . $unit : '';
        if ($a !== null && $b !== null) { return $a === $b ? $a . $u : tc_t('de {a} à {b}', ['a' => $a, 'b' => $b]) . $u; }
        return $a !== null ? tc_t('au moins {n}', ['n' => $a]) . $u : tc_t('au plus {n}', ['n' => $b]) . $u; };
    return match ($k) {
        'pages' => tc_t('pages : {x}', ['x' => $rng($v)]), 'duree' => tc_t('durée : {x}', ['x' => $rng($v, 'min')]),
        'classe' => tc_t('classe : {x}', ['x' => $rng($v)]), 'regiment' => tc_t('régiment : {x}', ['x' => $v]),
        'dot' => tc_t('dot ou montant : {x}', ['x' => $rng($v, tc_t('€ d’aujourd’hui'))]), 'cm' => tc_t('ADN partagé : {x}', ['x' => $rng($v, 'cM')]),
        'haplogroupe' => tc_t('haplogroupe : {x}', ['x' => $v]), 'importe' => tc_t('importé depuis : {x}', ['x' => $v]), 'saisipar' => tc_t('saisi par : {x}', ['x' => $v]),
        'rempli' => tc_t('fiche remplie : {x}', ['x' => $rng($v, '%')]),
        'etatenquete' => ['open' => tc_t('enquête en cours'), 'paused' => tc_t('enquête en pause'), 'closed' => tc_t('enquête terminée')][$v] ?? '',
        'liturgie' => ['careme' => tc_t('pendant le Carême'), 'avent' => tc_t('pendant l’Avent')][$v] ?? '',
        'meteo' => ['pluie' => tc_t('un jour de pluie'), 'neige' => tc_t('un jour de neige'), 'gel' => tc_t('un jour de gel'), 'chaleur' => tc_t('un jour de chaleur (30 °C et plus)'), 'sec' => tc_t('un jour sans pluie')][$v] ?? '',
        'dupimg' => tc_t('doublon d’image (même fichier)'), 'blesse' => tc_t('blessé ou gazé'), 'testament' => tc_t('a fait un testament'), 'adn' => tc_t('testé ADN'),
        'memejour' => tc_t('le même jour qu’un événement de l’histoire'), 'tache' => tc_t('tâche ouverte'), 'epingle' => tc_t('épinglé'), 'vu' => tc_t('vu récemment'),
        'pistes' => tc_t('pistes à creuser'), 'actemanquant' => tc_t('acte manquant (ancêtres)'), 'findeligne' => tc_t('fin de ligne'), 'incoh' => tc_t('incohérence'),
        'doublon' => tc_t('doublon possible'), 'homonyme' => tc_t('homonyme'), 'averifier' => tc_t('à vérifier'), 'hypothese' => tc_t('hypothèse en cours'), 'arelire' => tc_t('à relire'),
        default => null,
    };
}

/* ═════════════════════════════ Les calculs ═════════════════════════════ */

/** « 3 juillet 1832 » (ou la date convertie d'un autre calendrier) → [année, mois, jour] ; null si la date n'est pas exacte au jour */
function tcw_exact(?string $text, ?string $cal, ?string $conv): ?array
{
    static $memo = [];
    $t = (string) (($cal ?? 'gregorian') !== 'gregorian' && trim((string) $conv) !== '' ? $conv : $text);
    if (isset($memo[$t])) { return $memo[$t] ?: null; }
    if (count($memo) > 50000) { $memo = []; }
    $p = function_exists('cal_parse_date') && trim($t) !== '' ? cal_parse_date($t) : null;
    $r = $p && $p[1] !== null && $p[2] !== null && empty($p[3]) && checkdate((int) $p[1], (int) $p[2], (int) $p[0]) ? [(int) $p[0], (int) $p[1], (int) $p[2]] : [];
    $memo[$t] = $r;
    return $r ?: null;
}

/** le numéro du jour julien d'une date (grégorienne, ou julienne avant 1583 : les registres d'avant la réforme) */
function tcw_jdn(int $y, int $m, int $d, bool $julian): int
{
    $a = intdiv(14 - $m, 12); $yy = $y + 4800 - $a; $mm = $m + 12 * $a - 3;
    return $julian ? $d + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - 32083
        : $d + intdiv(153 * $mm + 2, 5) + 365 * $yy + intdiv($yy, 4) - intdiv($yy, 100) + intdiv($yy, 400) - 32045;
}

/** Pâques (jour julien) : calcul grégorien (Meeus/Jones/Butcher) depuis 1583, julien avant */
function tcw_easter(int $y): int
{
    if ($y < 1583) {
        $a = $y % 4; $b = $y % 7; $c = $y % 19; $d = (19 * $c + 15) % 30; $e = (2 * $a + 4 * $b - $d + 34) % 7;
        $m = intdiv($d + $e + 114, 31); $day = (($d + $e + 114) % 31) + 1;
        return tcw_jdn($y, $m, $day, true);
    }
    $a = $y % 19; $b = intdiv($y, 100); $c = $y % 100; $d = intdiv($b, 4); $e = $b % 4; $f = intdiv($b + 8, 25); $g = intdiv($b - $f + 1, 3);
    $h = (19 * $a + $b - $d - $g + 15) % 30; $i = intdiv($c, 4); $k = $c % 4; $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7; $m = intdiv($a + 11 * $h + 22 * $l, 451);
    $mo = intdiv($h + $l - 7 * $m + 114, 31); $day = (($h + $l - 7 * $m + 114) % 31) + 1;
    return tcw_jdn($y, $mo, $day, false);
}

/** 'careme' (du mercredi des Cendres au Samedi saint), 'avent' (du 4e dimanche avant Noël au 24 décembre) ou '' */
function tcw_liturgy(?string $text, ?string $cal, ?string $conv): string
{
    $x = tcw_exact($text, $cal, $conv);
    if (!$x) { return ''; }
    [$y, $m, $d] = $x; $jul = $y < 1583; $j = tcw_jdn($y, $m, $d, $jul);
    $e = tcw_easter($y);
    if ($j >= $e - 46 && $j <= $e - 1) { return 'careme'; }
    if ($m === 11 || $m === 12) {
        $eve = tcw_jdn($y, 12, 24, $jul); $sun4 = $eve - (($eve + 1) % 7); // le dimanche le 24 ou juste avant (0 = dimanche)
        if ($j >= $sun4 - 21 && $j <= $eve) { return 'avent'; }
    }
    return '';
}

/** la date exacte au jour (AAAA-MM-JJ) ou '' */
function tcw_day(?string $text, ?string $cal, ?string $conv): string
{
    $x = tcw_exact($text, $cal, $conv);
    return $x ? sprintf('%04d-%02d-%02d', $x[0], $x[1], $x[2]) : '';
}

/** Indice INSEE (base 2025 = 100) et euros d'aujourd'hui pour 1 livre / 1 franc avant 1901 : copie de assets/js/app-autrefois-engine.js */
const TCW_INSEE = [1901 => .03, 1902 => .03, 1903 => .03, 1904 => .03, 1905 => .03, 1906 => .03, 1907 => .03, 1908 => .03, 1909 => .03, 1910 => .03, 1911 => .04, 1912 => .04, 1913 => .04, 1914 => .04, 1915 => .04,
    1916 => .05, 1917 => .06, 1918 => .07, 1919 => .1, 1920 => .13, 1921 => .12, 1922 => .12, 1923 => .12, 1924 => .14, 1925 => .15, 1926 => .2, 1927 => .21, 1928 => .21, 1929 => .21, 1930 => .22, 1931 => .21,
    1932 => .19, 1933 => .18, 1934 => .18, 1935 => .17, 1936 => .17, 1937 => .22, 1938 => .25, 1939 => .26, 1940 => .31, 1941 => .37, 1942 => .45, 1943 => .55, 1944 => .68, 1945 => 1, 1946 => 1.53, 1947 => 2.29,
    1948 => 3.63, 1949 => 4.11, 1950 => 4.52, 1951 => 5.25, 1952 => 5.88, 1953 => 5.78, 1954 => 5.8, 1955 => 5.86, 1956 => 6.1, 1957 => 6.29, 1958 => 7.23, 1959 => 7.68, 1960 => 7.96, 1961 => 8.23, 1962 => 8.62,
    1963 => 9.03, 1964 => 9.34, 1965 => 9.57, 1966 => 9.83, 1967 => 10.1, 1968 => 10.56, 1969 => 11.24, 1970 => 11.82, 1971 => 12.49, 1972 => 13.26, 1973 => 14.49, 1974 => 16.48, 1975 => 18.41, 1976 => 20.19,
    1977 => 22.08, 1978 => 24.08, 1979 => 26.67, 1980 => 30.28, 1981 => 34.34, 1982 => 38.4, 1983 => 42.1, 1984 => 45.22, 1985 => 47.85, 1986 => 49.12, 1987 => 50.67, 1988 => 52.03, 1989 => 53.91, 1990 => 55.72,
    1991 => 57.54, 1992 => 58.87, 1993 => 60.11, 1994 => 61.1, 1995 => 62.26, 1996 => 63.46, 1997 => 64.23, 1998 => 64.65, 1999 => 65, 2000 => 66.08, 2001 => 67.16, 2002 => 68.46, 2003 => 69.89, 2004 => 71.39,
    2005 => 72.64, 2006 => 73.85, 2007 => 74.95, 2008 => 77.06, 2009 => 77.13, 2010 => 78.31, 2011 => 79.96, 2012 => 81.52, 2013 => 82.23, 2014 => 82.65, 2015 => 82.68, 2016 => 82.83, 2017 => 83.68,
    2018 => 85.23, 2019 => 86.18, 2020 => 86.59, 2021 => 88.01, 2022 => 92.61, 2023 => 97.12, 2024 => 99.07, 2025 => 100];
const TCW_BEFORE = [[1500, 30], [1600, 17], [1650, 15.5], [1700, 14.6], [1750, 12.2], [1789, 8.5], [1795, 7.2], [1800, 6.7], [1820, 5.9], [1850, 5.5], [1870, 5.1], [1890, 5.2], [1900, 5.08]];

function tcw_era(int $y): string { return $y < 1795 ? 'livre' : ($y < 1960 ? 'franc' : ($y < 2002 ? 'nf' : 'euro')); }

/** euros d'aujourd'hui pour 1 unité de la monnaie de l'année (euroPerUnit) */
function tcw_euro_per_unit(int $y): float
{
    if ($y >= 1901) { $yy = min($y, 2025); $e = tcw_era($yy); $in = $e === 'franc' ? 1 / (100 * 6.55957) : ($e === 'nf' ? 1 / 6.55957 : 1); return $in * 100 / TCW_INSEE[$yy]; }
    $same = array_values(array_filter(TCW_BEFORE, static fn($r) => tcw_era($r[0]) === tcw_era($y))); $R = $same ?: TCW_BEFORE;
    if ($y <= $R[0][0]) { return (float) $R[0][1]; }
    if ($y >= $R[count($R) - 1][0]) { return (float) $R[count($R) - 1][1]; }
    for ($i = 1; $i < count($R); $i++) { [$y1, $v1] = $R[$i - 1]; [$y2, $v2] = $R[$i]; if ($y <= $y2) { return $v1 * pow($v2 / $v1, ($y - $y1) / ($y2 - $y1)); } }
    return (float) $R[count($R) - 1][1];
}

/** un montant d'un acte (unité de lib/successions.php : SUCC_UNITS) → euros d'aujourd'hui (worth) ; null si l'unité ou l'année manque */
function tcw_worth($amount, string $unit, $year): ?float
{
    $v = (float) $amount; $y = (int) $year;
    if ($v <= 0 || $y < 1600 || $y > 2030) { return null; }
    [$kind, $v] = match ($unit) { 'livre' => ['deniers', $v * 240], 'sou' => ['deniers', $v * 12], 'denier' => ['deniers', $v], 'ecu' => ['deniers', $v * 720],
        'franc' => ['franc', $v], 'centime' => ['franc', $v / 100], 'ancien' => ['af', $v], 'euro' => ['euro', $v], default => ['', 0.0] };
    if ($kind === '') { return null; }
    $e = tcw_era($y); $G = 81 / 80; $EF = 6.55957;
    switch ($kind) {
        case 'deniers': $n = $v / 240; if ($e !== 'livre') { $n /= $G; if ($e !== 'franc') { $n = $e === 'nf' ? $n / 100 : $n / 100 / $EF; } } break;
        case 'franc': $n = $e === 'livre' ? $v * $G : ($e === 'euro' ? $v / $EF : $v); break;
        case 'af': $n = ($e === 'nf' || $e === 'euro') ? $v / 100 / ($e === 'euro' ? $EF : 1) : ($e === 'livre' ? $v * $G : $v); break;
        default: $n = $e === 'euro' ? $v : $v * $EF * ($e === 'nf' ? 1 : 100);
    }
    return $n * tcw_euro_per_unit($y);
}

/** les ancêtres (Sosa) de la personne de départ : [sosa => id] */
function tcw_sosa(PDO $pdo): array
{
    $root = tc_sosa_root($pdo);
    if (!$root || !function_exists('sosa_positions')) { return []; }
    try { return sosa_positions($pdo, $root, 20000)['positions'] ?? []; } catch (Throwable $_) { return []; }
}

/** 🌦 les personnes dont un événement (exact au jour, en un lieu situé) tombe un jour de pluie, neige, gel, chaleur, sans pluie (packs météo installés) */
function tcw_weather_people(PDO $pdo, string $what): array
{
    if (!function_exists('meteo_for_event')) { require_once __DIR__ . '/meteo.php'; }
    if (!function_exists('meteo_files') || !meteo_files()) { return []; }
    $rows = $pdo->query("SELECT e.id, e.date_text, e.date_calendar, e.date_converted, e.year, pl.id AS pid, pl.latitude AS lat, pl.longitude AS lon FROM events e JOIN places pl ON pl.id=e.place_id
        WHERE e.year>0 AND pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL AND (e.person_id IS NOT NULL OR e.family_id IS NOT NULL) ORDER BY e.year DESC, e.id")->fetchAll(PDO::FETCH_ASSOC);
    $span = []; $ids = [];
    foreach ($rows as $r) {
        $p = (int) $r['pid'];
        if (!array_key_exists($p, $span)) { try { $span[$p] = meteo_span((float) $r['lat'], (float) $r['lon']); } catch (Throwable $_) { $span[$p] = null; } }
        $s = $span[$p]; $y = (int) $r['year'];
        if (!$s || $y < $s['from'] || $y > $s['to'] || !tcw_exact($r['date_text'], $r['date_calendar'], $r['date_converted'])) { continue; }
        $ids[] = (int) $r['id'];
        if (count($ids) >= TCW_METEO_MAX) { break; }
    }
    $hit = []; $t0 = microtime(true);
    foreach (array_chunk($ids, 400) as $chunk) {
        foreach (meteo_event_rows($pdo, $chunk) as $e) {
            if (microtime(true) - $t0 > 8) { break 2; }
            try { $w = meteo_for_event($e); } catch (Throwable $_) { continue; }
            $d = !empty($w['ok']) && is_array($w['day'] ?? null) ? $w['day'] : null;
            if (!$d) { continue; }
            $ok = match ($what) { 'pluie' => ($d['rr'] ?? 0) >= 1, 'neige' => ($d['sn'] ?? 0) > 0, 'gel' => isset($d['tn']) && $d['tn'] < 0,
                'chaleur' => isset($d['tx']) && $d['tx'] >= 30, 'sec' => isset($d['rr']) && (float) $d['rr'] === 0.0, default => false };
            if ($ok) { $hit[] = (int) $e['id']; }
        }
    }
    if (!$hit) { return []; }
    $out = [];
    foreach (array_chunk($hit, 400) as $chunk) {
        $mk = implode(',', array_map('intval', $chunk));
        foreach ($pdo->query("SELECT person_id FROM events WHERE id IN ($mk) AND person_id IS NOT NULL UNION SELECT f.partner1_id FROM events e JOIN families f ON f.id=e.family_id WHERE e.id IN ($mk)
            UNION SELECT f.partner2_id FROM events e JOIN families f ON f.id=e.family_id WHERE e.id IN ($mk)")->fetchAll(PDO::FETCH_COLUMN) as $pid) { if ($pid) { $out[] = (int) $pid; } }
    }
    return $out;
}

/** 📥 « importé depuis … » : les fiches ajoutées par les derniers imports (reçus « ↶ Annuler », 20 au plus) et par les archives en ligne (so_imports) */
function tcw_import_people(PDO $pdo, string $what): array
{
    $w = tc_fold_key($what); $out = [];
    $has = static fn(string $s) => $w !== '' && str_contains(tc_fold_key($s), $w);
    $dir = defined('DATA_DIR') ? DATA_DIR . '/cache/import-receipts' : '';
    foreach ($dir !== '' && is_dir($dir) ? (glob($dir . '/*.json') ?: []) : [] as $file) {
        $r = json_decode((string) @file_get_contents($file), true);
        if (!is_array($r) || !$has((string) ($r['label'] ?? '') . ' ' . (string) ($r['kind'] ?? '') . ' ' . (string) ($r['at'] ?? ''))) { continue; }
        $rg = $r['ranges']['persons'] ?? null;
        if (is_array($rg) && count($rg) === 2) { $s = $pdo->prepare('SELECT id FROM persons WHERE id>? AND id<=?'); $s->execute([(int) $rg[0], (int) $rg[1]]); foreach ($s->fetchAll(PDO::FETCH_COLUMN) as $id) { $out[] = (int) $id; } }
    }
    if (tc_has_table($pdo, 'so_imports')) {
        foreach ($pdo->query("SELECT person_id, kind, summary FROM so_imports WHERE person_id>0 AND undone_at=''")->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($has($r['kind'] . ' ' . $r['summary'])) { $out[] = (int) $r['person_id']; } }
    }
    return $out;
}

/** ✔ « Fiche remplie à » : le même calcul que la fiche (api.php : completion_score), pour toutes les fiches d'un coup → [id => %] */
function tcw_completion(PDO $pdo): array
{
    $one = static function (string $sql) use ($pdo): array { $o = []; try { foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_NUM) as $r) { $o[(int) $r[0]] = $r[1] ?? 1; } } catch (Throwable $_) {} return $o; };
    $full = static fn($t) => function_exists('is_full_date') ? is_full_date((string) $t) : (bool) tcw_exact((string) $t, null, null);
    $ev = [];
    foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag, e.date_text, e.year, e.place_id, COALESCE(e.fact_confidence,'unknown') AS fc FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL") as $r) {
        $p = (int) $r['person_id']; $x = &$ev[$p]; $x ??= ['n' => 0, 'conf' => 0, 'hb' => false, 'fb' => false, 'pb' => false, 'hd' => false, 'fd' => false, 'pd' => false];
        $x['n']++; if (in_array($r['fc'], ['certain', 'deduced', 'estimated', 'doubt'], true)) { $x['conf']++; }
        $date = (string) $r['date_text'];
        if ($r['gedcom_tag'] === 'BIRT') { $x['hb'] = $date !== '' || !empty($r['year']); $x['fb'] = $x['fb'] || $full($date); $x['pb'] = !empty($r['place_id']); }
        if ($r['gedcom_tag'] === 'DEAT') { $x['hd'] = $date !== '' || !empty($r['year']); $x['fd'] = $x['fd'] || $full($date); $x['pd'] = !empty($r['place_id']); }
        unset($x);
    }
    $parents = $one('SELECT fc.child_id, 1 FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id IS NOT NULL OR f.partner2_id IS NOT NULL');
    $partners = $one('SELECT partner1_id, 1 FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL UNION SELECT partner2_id, 1 FROM families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL');
    $children = $one('SELECT f.partner1_id, 1 FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE f.partner1_id IS NOT NULL UNION SELECT f.partner2_id, 1 FROM families f JOIN family_children fc ON fc.family_id=f.id WHERE f.partner2_id IS NOT NULL');
    $sources = $one("SELECT entity_id, 1 FROM source_links WHERE entity_type='person' UNION SELECT e.person_id, 1 FROM source_links sl JOIN events e ON sl.entity_type='event' AND e.id=sl.entity_id WHERE e.person_id IS NOT NULL")
        + (tc_has_table($pdo, 'evidence_records') ? $one('SELECT person_id, 1 FROM evidence_records WHERE person_id IS NOT NULL') : []);
    $media = $one("SELECT entity_id, 1 FROM media_links WHERE entity_type='person' UNION SELECT e.person_id, 1 FROM media_links ml JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE e.person_id IS NOT NULL UNION SELECT id, 1 FROM persons WHERE portrait_media_id IS NOT NULL")
        + (tc_has_table($pdo, 'investigations') ? $one('SELECT person_id, 1 FROM investigations') : []) + (tc_has_table($pdo, 'notes') ? $one("SELECT entity_id, 1 FROM notes WHERE entity_type='person'") : []);
    $cols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $ss = in_array('spouse_status', $cols, true) ? 'spouse_status' : "''"; $cs = in_array('children_status', $cols, true) ? 'children_status' : "''";
    $out = [];
    foreach ($pdo->query("SELECT id, first_name, last_name, living_status, $ss AS ss, $cs AS cs FROM persons") as $p) {
        $id = (int) $p['id']; $x = $ev[$id] ?? ['n' => 0, 'conf' => 0, 'hb' => false, 'fb' => false, 'pb' => false, 'hd' => false, 'fd' => false, 'pd' => false];
        $living = $p['living_status'] === 'living'; $hdl = $x['hd'] || $living;
        $w = static fn(bool $ok, bool $part = false) => $ok ? 1 : ($part ? 0.45 : 0);
        $items = [$w(trim($p['first_name'] . ' ' . $p['last_name']) !== ''), $w($x['fb'], $x['hb']), $w($x['pb']), $w($hdl), $w($living || $x['fd'], $hdl),
            $w($hdl && !$x['pd'] ? $living : true, $hdl), $w(isset($parents[$id])), $w(isset($partners[$id]) || in_array($p['ss'], ['none', 'none_suspected'], true)),
            $w(isset($children[$id]) || in_array($p['cs'], ['none', 'none_suspected'], true)), $w(isset($sources[$id])), $w(isset($media[$id]))];
        if ($x['n'] > 0) { $items[] = $w($x['conf'] === $x['n'], $x['conf'] > 0); }
        $out[$id] = (int) round(array_sum($items) / count($items) * 100);
    }
    return $out;
}

/** 📜 « à relire » : les transcriptions de l'Atelier lues mais pas relues (comme lib/recueil_etat.php : ni « relue » ni « finie », pas toutes les lignes cochées, sans mot douteux) */
function tcw_reread_acts(PDO $pdo): array
{
    if (!tc_has_table($pdo, 'act_transcriptions') || !function_exists('recueil_text_lines')) { return []; }
    $out = [];
    foreach ($pdo->query("SELECT id, body, data_json FROM act_transcriptions WHERE trim(body)<>''") as $a) {
        $body = (string) $a['body']; $d = json_decode((string) $a['data_json'], true) ?: [];
        if (in_array($d['status'] ?? '', ['checked', 'done'], true) || recueil_doubt_marks($body)) { continue; }
        $lines = recueil_text_lines($body); $keys = array_flip(array_map('strval', is_array($d['reviewed'] ?? null) ? $d['reviewed'] : []));
        $rev = count(array_filter($lines, static fn($l) => isset($keys[recueil_line_key($l)])));
        if ($lines && $rev >= count($lines)) { continue; }
        $out[] = (int) $a['id'];
    }
    return $out;
}

/* ═════════════════════════════ Les filtres ═════════════════════════════ */

/**
 * Appelé par tc_search_data quand les sortes sont prêtes : remplit les ensembles (tables temporaires) des critères en service,
 * leurs paramètres, et ajoute à chaque sorte le SQL des critères qui la concernent (une sorte sans le critère est « laissée de côté »).
 */
function tcw_prepare(PDO $pdo, array $o, array &$params, array &$kinds, bool $kiosk): void
{
    $f = $o['f'] ?? [];
    $on = array_values(array_intersect(array_keys($f), array_merge(TCW_FLAGS, TCW_RANGE, TCW_TEXT, array_keys(TCW_ENUM))));
    if (!$on) { return; }
    $has = static fn(string $k) => in_array($k, $on, true);
    $T = static fn(string $t) => tc_has_table($pdo, $t);
    $pdo->sqliteCreateFunction('tcw_lit', 'tcw_liturgy', 3);
    $pdo->sqliteCreateFunction('tcw_day', 'tcw_day', 3);
    $fill = static function (string $name, array $ids) use ($pdo): string { tc_temp_fill($pdo, $name, array_values(array_unique($ids))); return "SELECT id FROM temp.$name"; };
    $col = static fn(string $sql) => array_map('intval', $pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN));
    $fl = static fn(string $expr, string $n) => fold_like_sql("COALESCE($expr,'')", ":w{$n}_r", ":w{$n}_f", ":w{$n}_l");
    $rng = static fn(string $expr, string $n) => "($expr) BETWEEN CAST(:w{$n}1 AS REAL) AND CAST(:w{$n}2 AS REAL)";
    foreach (TCW_TEXT as $k) { if ($has($k)) { [$params[":w{$k}_r"], $params[":w{$k}_f"], $params[":w{$k}_l"]] = fold_like_params((string) $f[$k]); } }
    foreach (TCW_RANGE as $k) { if ($has($k)) { $params[":w{$k}1"] = $f[$k][0] ?? -999999999; $params[":w{$k}2"] = $f[$k][1] ?? 999999999; } }
    foreach (array_keys(TCW_ENUM) as $k) { if ($has($k) && $k !== 'meteo') { $params[":w{$k}"] = $f[$k]; } }
    $mil = tc_has_col($pdo, 'persons', 'military_data') ? "CASE WHEN json_valid(p.military_data) THEN p.military_data END" : 'NULL';
    $evp = static fn(string $cond) => tc_people_with_event_sql($cond); // les événements de la personne, et ceux de ses mariages
    $P = []; $M = []; $A = []; $I = []; $SA = []; $SC = []; $BK = [];
    foreach ($on as $k) {
        switch ($k) {
            /* 🖼 Documents */
            case 'pages':
                if ($T('media_pages')) {
                    $set = '(SELECT set_id FROM media_pages WHERE media_id=m.id)';
                    $M[$k] = '(' . $rng("CASE WHEN m.id IN (SELECT media_id FROM media_pages) THEN (SELECT count(*) FROM media_pages x WHERE x.set_id=$set) WHEN m.media_type='image' THEN 1 END", $k)
                        . " AND (m.id NOT IN (SELECT media_id FROM media_pages) OR m.id=(SELECT x.media_id FROM media_pages x WHERE x.set_id=$set ORDER BY x.position, x.media_id LIMIT 1)))";
                } else { $M[$k] = "(m.media_type='image' AND " . $rng('1', $k) . ')'; }
                break;
            case 'duree': $M[$k] = tc_has_col($pdo, 'media', 'duration_seconds') ? '(COALESCE(m.duration_seconds,0)>0 AND ' . $rng('m.duration_seconds/60.0', $k) . ')' : '0'; break;
            case 'dupimg':
                $M[$k] = $T('image_prints') ? 'm.id IN (SELECT a.media_id FROM image_prints a JOIN image_prints b ON b.sha1=a.sha1 AND b.media_id<>a.media_id WHERE a.sha1<>\'\''
                    . ($T('image_not_duplicates') ? ' AND NOT EXISTS (SELECT 1 FROM image_not_duplicates n WHERE (n.media_a=a.media_id AND n.media_b=b.media_id) OR (n.media_a=b.media_id AND n.media_b=a.media_id))' : '') . ')' : '0';
                break;
            /* ⚔ Militaire */
            case 'classe': $P[$k] = $rng("CAST(json_extract($mil,'$.classe_mobilisation') AS INTEGER)", $k) . " AND trim(COALESCE(json_extract($mil,'$.classe_mobilisation'),''))<>''"; break;
            case 'regiment':
                $P[$k] = '(' . $fl("json_extract($mil,'$.corps_armee_active')||' '||COALESCE(json_extract($mil,'$.corps_disponibilite'),'')||' '||COALESCE(json_extract($mil,'$.corps_territoriale'),'')||' '||COALESCE(json_extract($mil,'$.services_mutations'),'')", $k)
                    . ($T('poilu_units') ? ' OR p.id IN (SELECT person_id FROM poilu_units WHERE ' . $fl('unit_name', $k) . ')' : '') . ')';
                break;
            case 'blesse':
                $P[$k] = '(' . ($T('poilu_events') ? "p.id IN (SELECT person_id FROM poilu_events WHERE kind IN ('blesse','gaze')) OR " : '') . "lower(COALESCE(json_extract($mil,'$.services_mutations'),'')) LIKE '%bless%')";
                break;
            /* 💰 Biens */
            case 'testament':
                $ok = $T('succession_acts') && $T('succession_people');
                $P[$k] = '(' . ($ok ? "p.id IN (SELECT sp.person_id FROM succession_people sp JOIN succession_acts sa ON sa.id=sp.act_id WHERE sa.kind='testament' AND sa.deleted_at IS NULL AND sp.zone='main' AND sp.person_id IS NOT NULL) OR " : '')
                    . ($T('succ_cases') && tc_has_col($pdo, 'succ_cases', 'testament') ? "p.id IN (SELECT deceased_id FROM succ_cases WHERE deleted_at IS NULL AND trim(COALESCE(testament,''))<>'' AND deceased_id IS NOT NULL) OR " : '')
                    . "p.id IN (SELECT e.person_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag='WILL' AND e.person_id IS NOT NULL))";
                if ($T('succession_acts')) { $SA[$k] = "sa.kind='testament'"; }
                if ($T('succ_cases') && tc_has_col($pdo, 'succ_cases', 'testament')) { $SC[$k] = "trim(COALESCE(sc.testament,''))<>''"; }
                break;
            case 'dot':
                $acts = []; $a1 = $f[$k][0] ?? null; $a2 = $f[$k][1] ?? null;
                if ($T('succession_goods') && $T('succession_acts')) {
                    foreach ($pdo->query("SELECT g.act_id, g.value_amount, g.value_unit, a.year FROM succession_goods g JOIN succession_acts a ON a.id=g.act_id WHERE a.deleted_at IS NULL AND g.value_amount>0") as $g) {
                        $eur = tcw_worth($g['value_amount'], (string) $g['value_unit'], $g['year']);
                        if ($eur !== null && ($a1 === null || $eur >= $a1) && ($a2 === null || $eur <= $a2)) { $acts[] = (int) $g['act_id']; }
                    }
                }
                $sa = $fill('tcw_dota', $acts);
                $P[$k] = 'p.id IN (SELECT person_id FROM succession_people WHERE person_id IS NOT NULL AND act_id IN (' . $sa . '))';
                if (!$T('succession_people')) { $P[$k] = '0'; }
                if ($T('succession_acts')) { $SA[$k] = "sa.id IN ($sa)"; }
                break;
            /* 🧬 ADN */
            case 'adn': $P[$k] = $T('dna_kits') ? 'p.id IN (SELECT person_id FROM dna_kits WHERE person_id IS NOT NULL)' : '0'; break;
            case 'cm': $P[$k] = $T('dna_matches') ? 'p.id IN (SELECT person_id FROM dna_matches WHERE person_id IS NOT NULL AND shared_cm>0 AND ' . $rng('shared_cm', $k) . ')' : '0'; break;
            case 'haplogroupe':
                $params[':whg'] = mb_strtoupper(trim((string) $f[$k]));
                $P[$k] = $T('dna_kits') ? "p.id IN (SELECT person_id FROM dna_kits WHERE person_id IS NOT NULL AND (substr(upper(trim(haplo_y)),1,length(:whg))=:whg OR substr(upper(trim(haplo_mt)),1,length(:whg))=:whg))" : '0';
                break;
            /* 🌍 Contexte */
            case 'liturgie': $P[$k] = 'p.id IN (' . $evp("e.year>0 AND tcw_lit(e.date_text, e.date_calendar, e.date_converted)=:wliturgie") . ')'; break;
            case 'memejour':
                $days = [];
                $gz = dirname(__DIR__) . '/assets/data/l8c-dates.json.gz';
                $j = is_file($gz) ? json_decode((string) @gzdecode((string) @file_get_contents($gz)), true) : null;
                foreach (is_array($j['rows'] ?? null) ? $j['rows'] : [] as $r) { if (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) ($r['d'] ?? ''))) { $days[$r['d']] = true; } }
                if ($T('history_events')) { foreach ($pdo->query("SELECT date_text FROM history_events WHERE trim(date_text)<>''")->fetchAll(PDO::FETCH_COLUMN) as $t) { if (($d = tcw_day((string) $t, null, null)) !== '') { $days[$d] = true; } } }
                $pdo->exec('CREATE TEMP TABLE IF NOT EXISTS tcw_days (d TEXT PRIMARY KEY)'); $pdo->exec('DELETE FROM temp.tcw_days');
                $ins = $pdo->prepare('INSERT OR IGNORE INTO temp.tcw_days(d) VALUES(?)'); foreach (array_keys($days) as $d) { $ins->execute([$d]); }
                $years = implode(',', array_unique(array_map(static fn($d) => (int) substr($d, 0, 4), array_keys($days)))) ?: '0';
                $P[$k] = 'p.id IN (' . $evp("e.year IN ($years) AND tcw_day(e.date_text, e.date_calendar, e.date_converted) IN (SELECT d FROM temp.tcw_days)") . ')';
                break;
            case 'meteo': $P[$k] = 'p.id IN (' . $fill('tcw_meteo', tcw_weather_people($pdo, (string) $f[$k])) . ')'; break;
            /* 🧩 Mon travail */
            case 'etatenquete':
                if ($T('investigations')) { $I[$k] = 'i.status=:wetatenquete'; $P[$k] = 'p.id IN (SELECT person_id FROM investigations WHERE status=:wetatenquete)'; } else { $P[$k] = '0'; }
                break;
            case 'tache':
                if ($T('investigations') && tc_has_col($pdo, 'investigation_items', 'reminder_mode')) {
                    $open = "SELECT investigation_id FROM investigation_items WHERE reminder_mode<>'none' AND reminder_done=0";
                    $I[$k] = "i.id IN ($open)"; $P[$k] = "p.id IN (SELECT person_id FROM investigations WHERE id IN ($open))";
                } else { $P[$k] = '0'; }
                break;
            case 'epingle':
                $qn = $T('quick_notes') && tc_has_col($pdo, 'quick_notes', 'ctx_person_id'); $bk = $T('cx_baskets') && tc_has_col($pdo, 'cx_baskets', 'pinned');
                $P[$k] = '(' . ($qn ? 'p.id IN (SELECT ctx_person_id FROM quick_notes WHERE pinned=1 AND deleted_at IS NULL AND ctx_person_id>0) OR ' : '')
                    . ($bk ? "p.id IN (SELECT bi.ref_id FROM cx_basket_items bi JOIN cx_baskets b ON b.id=bi.basket_id WHERE b.pinned=1 AND bi.kind='person') OR " : '') . '0)';
                if ($qn && tc_has_col($pdo, 'quick_notes', 'ctx_investigation_id')) { $I[$k] = 'i.id IN (SELECT ctx_investigation_id FROM quick_notes WHERE pinned=1 AND deleted_at IS NULL AND ctx_investigation_id>0)'; }
                if ($bk) { $BK[$k] = 'b.pinned=1'; }
                break;
            case 'vu': $P[$k] = 'p.id IN (' . $fill('tcw_vu', tcw_seen()) . ')'; break;
            case 'importe': $P[$k] = 'p.id IN (' . $fill('tcw_imp', tcw_import_people($pdo, (string) $f[$k])) . ')'; break;
            case 'saisipar': $P[$k] = $T('fc_proposals') ? "p.id IN (SELECT person_id FROM fc_proposals WHERE person_id>0 AND (status='acceptee' OR direct=1) AND " . $fl('account_name', $k) . ')' : '0'; break;
            case 'pistes':
                $st = "status IN ('to_explore_priority','to_explore','promising')"; $or = [];
                if ($T('investigation_items')) {
                    $I[$k] = "i.id IN (SELECT investigation_id FROM investigation_items WHERE $st)";
                    $or[] = "p.id IN (SELECT i2.person_id FROM investigations i2 JOIN investigation_items ii ON ii.investigation_id=i2.id WHERE ii.$st)";
                    if ($T('investigation_item_persons')) { $or[] = "p.id IN (SELECT ip.person_id FROM investigation_item_persons ip JOIN investigation_items ii ON ii.id=ip.investigation_item_id WHERE ii.$st)"; }
                }
                if ($T('pistes')) { $or[] = "p.id IN (SELECT person_id FROM pistes WHERE status='new')"; }
                if ($T('vd_pistes')) { $or[] = "p.id IN (SELECT person_id FROM vd_pistes WHERE status='new')"; }
                $P[$k] = $or ? '(' . implode(' OR ', $or) . ')' : '0';
                break;
            case 'actemanquant':
                $ids = [];
                if (function_exists('research_gaps_data')) {
                    try { foreach (research_gaps_data($pdo, ['gen' => 10, 'limit' => 20000])['items'] ?? [] as $it) { if (in_array($it['kind'] ?? '', ['birth', 'marriage', 'death', 'contract', 'succession', 'military'], true)) { $ids[] = (int) $it['person_id']; } } } catch (Throwable $_) {}
                }
                $P[$k] = 'p.id IN (' . $fill('tcw_miss', $ids) . ')';
                break;
            case 'findeligne':
                $anc = array_values(array_unique(array_map('intval', tcw_sosa($pdo)))); $ids = [];
                if ($anc) {
                    tc_temp_fill($pdo, 'tcw_anc', $anc);
                    $ids = $col("SELECT a.id FROM temp.tcw_anc a WHERE NOT EXISTS (SELECT 1 FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE fc.child_id=a.id AND (f.partner1_id IS NOT NULL OR f.partner2_id IS NOT NULL))");
                }
                if ($T('closed_branches')) { $ids = array_merge($ids, $col("SELECT person_id FROM closed_branches WHERE direction='ascendance'"), $col("SELECT partner_id FROM closed_branches WHERE direction='ascendance' AND partner_id IS NOT NULL")); }
                if ($T('brick_walls')) { $ids = array_merge($ids, $col("SELECT person_id FROM brick_walls WHERE status<>'solved'")); }
                $P[$k] = 'p.id IN (' . $fill('tcw_end', $ids) . ')';
                break;
            /* ✔ Qualité */
            case 'incoh': case 'doublon':
                $ids = [];
                if (function_exists('controle_state')) {
                    try { foreach (controle_state($pdo)['alerts'] ?? [] as $a) { if ((($a['sort'] ?? '') === 'doublons') === ($k === 'doublon')) { foreach ($a['people'] ?? [] as $pid) { $ids[] = (int) $pid; } } } } catch (Throwable $_) {}
                }
                $P[$k] = 'p.id IN (' . $fill('tcw_' . $k, $ids) . ')';
                break;
            case 'homonyme':
                $P[$k] = "p.id IN (SELECT x.id FROM persons x JOIN (SELECT lc_fold(trim(first_name)) AS fn, lc_fold(trim(last_name)) AS ln FROM persons WHERE trim(COALESCE(first_name,''))<>'' AND trim(COALESCE(last_name,''))<>''
                    GROUP BY 1, 2 HAVING count(*)>1) h ON h.fn=lc_fold(trim(x.first_name)) AND h.ln=lc_fold(trim(x.last_name)))";
                if (!function_exists('register_search_fold')) { $P[$k] = str_replace('lc_fold(', 'lower(', $P[$k]); }
                break;
            case 'averifier':
                $ids = [];
                if (function_exists('doutes_rows')) { try { foreach (doutes_rows($pdo) as $r) { foreach ($r['people'] ?? [] as $pid) { $ids[] = (int) $pid; } } } catch (Throwable $_) {} }
                $P[$k] = 'p.id IN (' . $fill('tcw_chk', $ids) . ')';
                break;
            case 'hypothese': $P[$k] = $T('hypotheses') ? "(p.id IN (SELECT person_id FROM hypotheses WHERE status='open') OR p.id IN (SELECT related_person_id FROM hypotheses WHERE status='open' AND related_person_id IS NOT NULL))" : '0'; break;
            case 'arelire':
                $s = $fill('tcw_reread', tcw_reread_acts($pdo));
                $A[$k] = "a.id IN ($s)"; $M[$k] = "m.id IN (SELECT media_id FROM act_transcriptions WHERE media_id IS NOT NULL AND id IN ($s))";
                break;
            case 'rempli':
                $a1 = $f[$k][0] ?? null; $a2 = $f[$k][1] ?? null;
                $ids = array_keys(array_filter(tcw_completion($pdo), static fn($s) => ($a1 === null || $s >= $a1) && ($a2 === null || $s <= $a2)));
                $P[$k] = 'p.id IN (' . $fill('tcw_full', $ids) . ')';
                break;
        }
    }
    foreach (['person' => $P, 'media' => $M, 'act' => $A, 'investigation' => $I, 'succ_act' => $SA, 'succ_case' => $SC, 'basket' => $BK] as $kk => $list) {
        if (!isset($kinds[$kk])) { continue; }
        foreach ($list as $k => $sql) { $kinds[$kk]['f']['x_' . $k] = $sql; }
    }
}
