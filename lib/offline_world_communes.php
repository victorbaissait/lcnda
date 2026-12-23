<?php
declare(strict_types=1);

/**
 * 🏘 Les communes des autres pays sur le fond « Hors ligne » (lib/offline_map.php) : les packs tw-communes_<pays> installés à la
 * demande (lib/grands_packs.php, lot « w » ; assets/js/heritage-communes-monde.js) sont dessinés comme les communes de France,
 * à partir du zoom 9 (là où la France montre ses limites), et seulement pour la tuile demandée.
 * Pour que ce soit rapide, chaque pack est découpé une fois en petits fichiers par case de la grille (1°, 8° ou « grande »
 * selon la taille de la commune) dans SHARED_DATA_DIR/cache/offline-world-communes/<pack>-<date>-<taille>/ ; une tuile ne lit
 * que les quelques cases qu'elle touche. Le cache est refait quand le pack change (réinstallé, retiré, remis).
 * Rien n'est demandé à Internet. Aussi : owc_country_at (dans quel pays est ce point ? Natural Earth, livré) et owc_info
 * (les packs installés : nom, cadre, source, licence) pour la proposition « ⤓ Contours des communes de … » et les attributions.
 */

require_once __DIR__ . '/grands_packs_route.php';

const OWC_MIN_ZOOM = 9;
const OWC_LEVELS = [1 => 1.0, 8 => 8.0]; // case de 1° pour une commune de moins de 1°, de 8° pour moins de 8° ; au-delà : « grande »
/** Natural Earth (nom anglais) → code du pays : les pays proposés au téléchargement et ceux déjà livrés avec l'app */
const OWC_NE_ISO = [
    'France' => 'FR', 'Belgium' => 'BE', 'Switzerland' => 'CH', 'Luxembourg' => 'LU', 'Monaco' => 'MC', 'Andorra' => 'AD',
    'Germany' => 'DE', 'Austria' => 'AT', 'Italy' => 'IT', 'Spain' => 'ES', 'Portugal' => 'PT', 'Netherlands' => 'NL', 'Poland' => 'PL',
    'Czechia' => 'CZ', 'Denmark' => 'DK', 'Sweden' => 'SE', 'Norway' => 'NO', 'Finland' => 'FI', 'Hungary' => 'HU', 'Morocco' => 'MA',
    'Romania' => 'RO', 'Greece' => 'GR', 'Croatia' => 'HR', 'Bulgaria' => 'BG', 'Algeria' => 'DZ', 'Tunisia' => 'TN', 'Canada' => 'CA',
    'Brazil' => 'BR', 'Argentina' => 'AR', 'Mexico' => 'MX', 'Australia' => 'AU', 'Russia' => 'RU',
    'United Kingdom' => 'GB', 'Ireland' => 'IE', 'Slovakia' => 'SK', 'Slovenia' => 'SI', 'United States of America' => 'US',
    'Serbia' => 'RS', 'Bosnia and Herz.' => 'BA', 'Albania' => 'AL', 'Ukraine' => 'UA', 'Belarus' => 'BY', 'Lithuania' => 'LT',
    'Latvia' => 'LV', 'Estonia' => 'EE', 'Iceland' => 'IS', 'Turkey' => 'TR', 'Egypt' => 'EG', 'Libya' => 'LY', 'Senegal' => 'SN',
];

/** les packs installés : [clé => fichier] ; clé : « DE », ou « US_ca » pour une région d'un pays découpé (tw-communes_us_ca) */
function owc_installed(): array
{
    $out = [];
    foreach (glob(gp_dir() . '/tw-communes_*.json.gz') ?: [] as $f) {
        if (preg_match('/tw-communes_([a-z]{2})(?:_([a-z]{2,8}))?\.json\.gz$/', $f, $m)) { $out[strtoupper($m[1]) . (isset($m[2]) && $m[2] !== '' ? '_' . $m[2] : '')] = $f; }
    }
    ksort($out);
    return $out;
}

/** une signature courte de ce qui est installé (pour le cache des tuiles) : '' quand rien ne l'est */
function owc_signature(): string
{
    $s = '';
    foreach (owc_installed() as $cc => $f) { $s .= $cc . @filemtime($f) . '-' . @filesize($f) . ';'; }
    return $s === '' ? '' : substr(md5($s), 0, 10);
}

/** l'en-tête d'un pack (tout ce qui précède "rows" : nom, cadre, source, licence…), sans décoder les contours */
function owc_header(string $file): array
{
    $in = @gzopen($file, 'rb'); if (!$in) { return []; }
    $buf = '';
    while (!gzeof($in) && strlen($buf) < 65536) { $buf .= (string) gzread($in, 8192); if (($p = strpos($buf, '"rows"')) !== false) { $buf = substr($buf, 0, $p); break; } }
    gzclose($in);
    $j = json_decode(rtrim(rtrim($buf), ',') . '}', true);
    return is_array($j) ? $j : [];
}

/** GET gp_owc_info → {packs: [{cc, name, bbox, source, licence, licence_url, attr, url}]} */
function owc_info(): array
{
    $out = [];
    foreach (owc_installed() as $key => $f) {
        $h = owc_header($f); $cc = substr($key, 0, 2);
        $out[] = ['cc' => $cc, 'part' => (string) ($h['part'] ?? ''), 'part_name' => (string) ($h['partName'] ?? ''), 'name' => (string) ($h['name'] ?? $cc), 'bbox' => is_array($h['bbox'] ?? null) ? array_map('floatval', $h['bbox']) : null,
            'source' => (string) ($h['source'] ?? ''), 'licence' => (string) ($h['licence'] ?? ''), 'licence_url' => (string) ($h['licence_url'] ?? ''),
            'attr' => (string) ($h['attr'] ?? ''), 'url' => (string) ($h['url'] ?? '')];
    }
    return ['packs' => $out, 'min_zoom' => OWC_MIN_ZOOM];
}

/** le code d'un pays de Natural Earth (nom anglais) : OWC_NE_ISO, les noms abrégés ci-dessous, puis la liste des pays de l'app (noms et alias) */
function owc_ne_iso(string $ne): string
{
    static $map = null;
    if (isset(OWC_NE_ISO[$ne])) { return OWC_NE_ISO[$ne]; }
    $short = ['Marshall Is.' => 'MH', 'N. Mariana Is.' => 'MP', 'U.S. Virgin Is.' => 'VI', 'Guam' => 'GU', 'Puerto Rico' => 'PR', 'Solomon Is.' => 'SB', 'St. Vin. and Gren.' => 'VC',
        'St. Kitts and Nevis' => 'KN', 'Niue' => 'NU', 'Cook Is.' => 'CK', 'Aruba' => 'AW', 'Curaçao' => 'CW', 'Moldova' => 'MD', 'Macedonia' => 'MK', 'Eq. Guinea' => 'GQ',
        'Dominican Rep.' => 'DO', 'Faeroe Is.' => 'FO', 'N. Cyprus' => 'CY', 'Dem. Rep. Congo' => 'CD', 'Central African Rep.' => 'CF', 'Antigua and Barb.' => 'AG', 'S. Sudan' => 'SS',
        'Somaliland' => 'SO', 'W. Sahara' => 'EH', 'St-Martin' => 'MF', 'St-Barthélemy' => 'BL', 'St. Pierre and Miquelon' => 'PM', 'Fr. Polynesia' => 'PF', 'Wallis and Futuna Is.' => 'WF',
        'Jersey' => 'JE', 'Guernsey' => 'GG', 'Isle of Man' => 'IM', 'Vatican' => 'VA', 'Cayman Is.' => 'KY', 'British Virgin Is.' => 'VG', 'Turks and Caicos Is.' => 'TC', 'Falkland Is.' => 'FK',
        'Sint Maarten' => 'SX', 'Macao' => 'MO', 'Pitcairn Is.' => 'PN', 'Norfolk Island' => 'NF'];
    if (isset($short[$ne])) { return $short[$ne]; }
    if ($map === null) {
        $map = [];
        $fold = static fn(string $v) => trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower((string) (function_exists('transliterator_transliterate') ? transliterator_transliterate('Any-Latin; Latin-ASCII', $v) : iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $v)))));
        $j = json_decode((string) @file_get_contents(APP_ROOT . '/assets/data/geo/pays/index.json'), true);
        foreach ((array) ($j['countries'] ?? []) as $e) { if (!isset($e['c'])) { continue; } $map[$fold((string) ($e['n'] ?? ''))] ??= (string) $e['c']; foreach ((array) ($e['a'] ?? []) as $a) { $map[$fold((string) $a)] ??= (string) $e['c']; } }
        $map['__fold'] = $fold;
    }
    return $map[($map['__fold'])($ne)] ?? '';
}

/** GET gp_owc_where&lon=&lat= → {cc} : le pays sous ce point (Natural Earth, livré ; rien ne part sur Internet) */
function owc_country_at(float $lon, float $lat): string
{
    if (!function_exists('offline_world_countries')) { require_once __DIR__ . '/offline_map.php'; }
    static $bands = []; // par pays, les côtés de ses contours rangés par demi-degré de latitude : un point ne regarde que ceux de sa hauteur (des milliers de lieux à la suite)
    $x = $lon * 100; $y = $lat * 100;
    foreach (offline_world_countries() as $ci => $c) {
        [$x0, $y0, $x1, $y1] = $c['b'];
        if ($x < $x0 || $x > $x1 || $y < $y0 || $y > $y1) { continue; }
        if (!isset($bands[$ci])) {
            $bands[$ci] = [];
            foreach ($c['r'] as $r) {
                $n = intdiv(count($r), 2);
                for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
                    $yi = $r[2 * $i + 1]; $yj = $r[2 * $j + 1]; if ($yi == $yj) { continue; }
                    for ($k = (int) floor(min($yi, $yj) / 50), $last = (int) floor(max($yi, $yj) / 50); $k <= $last; $k++) { $bands[$ci][$k][] = [$r[2 * $i], $yi, $r[2 * $j], $yj]; }
                }
            }
        }
        $inside = false;
        foreach ($bands[$ci][(int) floor($y / 50)] ?? [] as [$xi, $yi, $xj, $yj]) {
            if ((($yi > $y) !== ($yj > $y)) && ($x < ($xj - $xi) * ($y - $yi) / ($yj - $yi) + $xi)) { $inside = !$inside; }
        }
        if ($inside) { return owc_ne_iso((string) $c['n']); }
    }
    return '';
}

/** le dossier découpé d'un pack (fait la première fois ; '' si le pack ne se lit pas) */
function owc_cells_dir(string $cc, string $file): string
{
    $root = SHARED_DATA_DIR . '/cache/offline-world-communes';
    $dir = $root . '/' . strtolower($cc) . '-' . @filemtime($file) . '-' . @filesize($file); // $cc : la clé (« de », « us_ca »)
    if (is_file($dir . '/meta.json')) { return $dir; }
    if (!is_dir($root)) { @mkdir($root, 0775, true); }
    $lock = @fopen($root . '/.lock', 'c');
    if ($lock) { flock($lock, LOCK_EX); }
    try {
        if (is_file($dir . '/meta.json')) { return $dir; }
        foreach (glob($root . '/' . strtolower($cc) . '-*') ?: [] as $old) { array_map('unlink', glob($old . '/*') ?: []); @rmdir($old); } // l'ancienne version du pays
        if (function_exists('memory_at_least')) { memory_at_least(max(512, (int) ceil((int) @filesize($file) / 1048576 * 160) + 256)); } // ≈ 90 Mo pour un pack de 0,9 Mo
        $j = json_decode((string) @gzdecode((string) @file_get_contents($file)), true);
        $topo = $j['topo'] ?? null;
        if (!is_array($topo) || !is_array($topo['arcs'] ?? null)) { return ''; }
        $geoms = $topo['objects']['z']['geometries'] ?? [];
        $sc = $topo['transform']['scale'] ?? [1, 1]; $tr = $topo['transform']['translate'] ?? [0, 0];
        unset($j);
        // les arcs : coordonnées absolues (5 décimales), à plat [lon, lat, lon, lat…]
        $arcs = [];
        foreach ($topo['arcs'] as $k => $arc) {
            $flat = []; $x = 0; $y = 0;
            foreach ($arc as $p) { $x += $p[0]; $y += $p[1]; $flat[] = round($x * $sc[0] + $tr[0], 5); $flat[] = round($y * $sc[1] + $tr[1], 5); }
            $arcs[$k] = $flat;
        }
        unset($topo);
        $cells = []; $n = 0;
        foreach ($geoms as $g) {
            $polys = ($g['type'] ?? '') === 'MultiPolygon' ? ($g['arcs'] ?? []) : (($g['type'] ?? '') === 'Polygon' ? [$g['arcs'] ?? []] : []);
            $rings = []; $x0 = INF; $y0 = INF; $x1 = -INF; $y1 = -INF; $best = 0.0; $lab = null;
            foreach ($polys as $poly) {
                foreach ($poly as $ringArcs) {
                    $r = [];
                    foreach ($ringArcs as $ai) {
                        $a = $ai >= 0 ? ($arcs[$ai] ?? []) : owc_reverse($arcs[~$ai] ?? []);
                        if ($r) { $a = array_slice($a, 2); }
                        array_push($r, ...$a);
                    }
                    $m = intdiv(count($r), 2); if ($m < 3) { continue; }
                    $area = 0.0; $sx = 0.0; $sy = 0.0;
                    for ($i = 0; $i < $m; $i++) {
                        $xa = $r[2 * $i]; $ya = $r[2 * $i + 1];
                        $x0 = min($x0, $xa); $x1 = max($x1, $xa); $y0 = min($y0, $ya); $y1 = max($y1, $ya);
                        $k2 = ($i + 1) % $m; $cr = $xa * $r[2 * $k2 + 1] - $r[2 * $k2] * $ya; $area += $cr; $sx += ($xa + $r[2 * $k2]) * $cr; $sy += ($ya + $r[2 * $k2 + 1]) * $cr;
                    }
                    if (abs($area) > $best && abs($area) > 1e-12) { $best = abs($area); $lab = [round($sx / (3 * $area), 5), round($sy / (3 * $area), 5)]; }
                    $rings[] = $r;
                }
            }
            if (!$rings) { continue; }
            $p = $g['properties'] ?? [];
            $span = max($x1 - $x0, $y1 - $y0);
            $lvl = 'g';
            foreach (OWC_LEVELS as $name => $size) { if ($span <= $size) { $lvl = $name . '_' . (int) floor($x0 / $size) . '_' . (int) floor($y0 / $size); break; } }
            $cells[$lvl][] = [(string) ($p['i'] ?? $n), (string) ($p['n'] ?? ''), [$x0, $y0, $x1, $y1], $lab ?? [($x0 + $x1) / 2, ($y0 + $y1) / 2], $rings];
            $n++;
        }
        $tmp = $dir . '.tmp' . getmypid();
        @mkdir($tmp, 0775, true);
        foreach ($cells as $k => $list) { file_put_contents($tmp . '/' . $k . '.json', json_encode($list, JSON_UNESCAPED_UNICODE)); }
        file_put_contents($tmp . '/meta.json', json_encode(['cc' => $cc, 'units' => $n, 'cells' => count($cells)]));
        if (!@rename($tmp, $dir)) { array_map('unlink', glob($tmp . '/*') ?: []); @rmdir($tmp); }
        return is_file($dir . '/meta.json') ? $dir : '';
    } finally { if ($lock) { flock($lock, LOCK_UN); fclose($lock); } }
}

function owc_reverse(array $flat): array
{
    $out = [];
    for ($i = count($flat) - 2; $i >= 0; $i -= 2) { $out[] = $flat[$i]; $out[] = $flat[$i + 1]; }
    return $out;
}

/** les communes des packs installés qui touchent ce cadre : [[id, nom, bbox, point de l'étiquette, anneaux]…] */
function owc_communes_in(float $w, float $s, float $e, float $n): array
{
    $out = [];
    foreach (owc_installed() as $cc => $file) {
        $dir = owc_cells_dir($cc, $file); if ($dir === '') { continue; }
        $names = ['g'];
        foreach (OWC_LEVELS as $lv => $size) {
            for ($i = (int) floor($w / $size) - 1, $i1 = (int) floor($e / $size); $i <= $i1; $i++) {
                for ($j = (int) floor($s / $size) - 1, $j1 = (int) floor($n / $size); $j <= $j1; $j++) { $names[] = $lv . '_' . $i . '_' . $j; }
            }
        }
        foreach ($names as $k) {
            $f = $dir . '/' . $k . '.json'; if (!is_file($f)) { continue; }
            foreach ((array) json_decode((string) file_get_contents($f), true) as $c) {
                [$x0, $y0, $x1, $y1] = $c[2];
                if ($x1 < $w || $x0 > $e || $y1 < $s || $y0 > $n) { continue; }
                $out[$cc . ':' . $c[0]] = $c;
            }
        }
    }
    return array_values($out);
}

/** les chemins SVG des communes des autres pays dans une tuile (mêmes conventions que les communes de France) */
function owc_tile_paths(int $z, array $b, float $padLon, float $padLat, callable $px, callable $py, float $tol, int $dec, array &$labels): string
{
    if ($z < OWC_MIN_ZOOM || !owc_installed()) { return ''; }
    $d = '';
    foreach (owc_communes_in($b['west'] - $padLon, $b['south'] - $padLat, $b['east'] + $padLon, $b['north'] + $padLat) as [$id, $name, $bb, $lab, $rings]) {
        foreach ($rings as $r) {
            $pts = []; $last = null; $m = count($r);
            for ($i = 0; $i + 1 < $m; $i += 2) {
                $p = [round($px((float) $r[$i]), $dec), round($py((float) $r[$i + 1]), $dec)];
                if ($last && abs($p[0] - $last[0]) < $tol && abs($p[1] - $last[1]) < $tol) { continue; }
                $pts[] = $p; $last = $p;
            }
            if (count($pts) < 3) { continue; }
            $d .= 'M' . implode('L', array_map(static fn($p) => $p[0] . ' ' . $p[1], $pts)) . 'Z';
        }
        if ($z >= 11 && $name !== '') {
            $w = $px((float) $bb[2]) - $px((float) $bb[0]);
            $cx = $px((float) $lab[0]); $cy = $py((float) $lab[1]);
            if ($cx >= 0 && $cx <= 256 && $cy >= 0 && $cy <= 256 && ($w > 40 || $z >= 13)) {
                $labels[] = '<text x="' . round($cx, 1) . '" y="' . round($cy, 1) . '">' . htmlspecialchars($name, ENT_XML1) . '</text>';
            }
        }
    }
    return $d;
}

/** un nom de pays écrit à la main → son code (« Italie », « Italy », « Italia », « DE »…) ; '' si inconnu */
function owc_country_of_name(string $s): string
{
    static $map = null;
    $norm = static fn(string $v) => trim((string) preg_replace('/[^a-z0-9]+/', ' ', strtolower((string) (function_exists('transliterator_transliterate') ? transliterator_transliterate('Any-Latin; Latin-ASCII', $v) : iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $v)))));
    if ($map === null) {
        $map = [];
        foreach (OWC_NE_ISO as $n => $cc) { $map[$norm($n)] = $cc; }
        $j = json_decode((string) @file_get_contents(APP_ROOT . '/assets/data/geo/communes-monde.json'), true);
        foreach ((array) ($j['countries'] ?? []) as $e) { if (isset($e['n'], $e['c'])) { $map[$norm((string) $e['n'])] = (string) $e['c']; } }
        $map += ['deutschland' => 'DE', 'allemagne' => 'DE', 'osterreich' => 'AT', 'autriche' => 'AT', 'italia' => 'IT', 'italie' => 'IT', 'espana' => 'ES', 'espagne' => 'ES',
            'polska' => 'PL', 'pologne' => 'PL', 'nederland' => 'NL', 'pays bas' => 'NL', 'hollande' => 'NL', 'belgique' => 'BE', 'belgie' => 'BE', 'suisse' => 'CH', 'schweiz' => 'CH',
            'svizzera' => 'CH', 'luxembourg' => 'LU', 'france' => 'FR', 'royaume uni' => 'GB', 'angleterre' => 'GB', 'england' => 'GB', 'ecosse' => 'GB', 'scotland' => 'GB',
            'irlande' => 'IE', 'eire' => 'IE', 'portugal' => 'PT', 'danemark' => 'DK', 'suede' => 'SE', 'sverige' => 'SE', 'norvege' => 'NO', 'norge' => 'NO', 'finlande' => 'FI',
            'suomi' => 'FI', 'hongrie' => 'HU', 'magyarorszag' => 'HU', 'maroc' => 'MA', 'roumanie' => 'RO', 'romania' => 'RO', 'grece' => 'GR', 'croatie' => 'HR', 'hrvatska' => 'HR',
            'bulgarie' => 'BG', 'algerie' => 'DZ', 'tunisie' => 'TN', 'bresil' => 'BR', 'brasil' => 'BR', 'argentine' => 'AR', 'mexique' => 'MX', 'mexico' => 'MX', 'australie' => 'AU',
            'russie' => 'RU', 'rossiya' => 'RU', 'tchequie' => 'CZ', 'republique tcheque' => 'CZ', 'cesko' => 'CZ', 'czech republic' => 'CZ', 'etats unis' => 'US', 'usa' => 'US'];
    }
    $s = trim($s); if ($s === '') { return ''; }
    if (preg_match('/^[A-Z]{2}$/', $s)) { return $s; }
    return $map[$norm($s)] ?? owc_ne_iso($s); // sinon : la liste des pays de l'app (noms français, alias en plusieurs langues)
}

/** la région (Natural Earth, assets/data/geo/pays/adm1-<CC>.json.gz, livré) sous un point : « US-CA », ou '' */
function owc_region_at(string $cc, float $lon, float $lat): string
{
    static $mem = [];
    if (!array_key_exists($cc, $mem)) {
        $mem[$cc] = [];
        $f = APP_ROOT . '/assets/data/geo/pays/adm1-' . $cc . '.json.gz';
        $j = is_file($f) ? json_decode((string) @gzdecode((string) file_get_contents($f)), true) : null;
        $t = $j['topo'] ?? null;
        if (is_array($t) && is_array($t['arcs'] ?? null)) {
            $sc = $t['transform']['scale'] ?? [1, 1]; $tr = $t['transform']['translate'] ?? [0, 0]; $arcs = [];
            foreach ($t['arcs'] as $k => $arc) { $flat = []; $x = 0; $y = 0; foreach ($arc as $p) { $x += $p[0]; $y += $p[1]; $flat[] = $x * $sc[0] + $tr[0]; $flat[] = $y * $sc[1] + $tr[1]; } $arcs[$k] = $flat; }
            foreach ($t['objects']['z']['geometries'] ?? [] as $g) {
                $polys = ($g['type'] ?? '') === 'MultiPolygon' ? ($g['arcs'] ?? []) : (($g['type'] ?? '') === 'Polygon' ? [$g['arcs'] ?? []] : []);
                $rings = []; $b = [INF, INF, -INF, -INF];
                foreach ($polys as $poly) { foreach ($poly as $ra) { $r = []; foreach ($ra as $ai) { $a = $ai >= 0 ? ($arcs[$ai] ?? []) : owc_reverse($arcs[~$ai] ?? []); if ($r) { $a = array_slice($a, 2); } array_push($r, ...$a); }
                    for ($i = 0; $i + 1 < count($r); $i += 2) { $b = [min($b[0], $r[$i]), min($b[1], $r[$i + 1]), max($b[2], $r[$i]), max($b[3], $r[$i + 1])]; } $rings[] = $r; } }
                $mem[$cc][] = ['id' => (string) ($g['properties']['i'] ?? ''), 'b' => $b, 'r' => $rings];
            }
        }
    }
    foreach ($mem[$cc] as $z) {
        if ($lon < $z['b'][0] || $lon > $z['b'][2] || $lat < $z['b'][1] || $lat > $z['b'][3]) { continue; }
        $in = false;
        foreach ($z['r'] as $r) { $n = intdiv(count($r), 2); for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) { $xi = $r[2 * $i]; $yi = $r[2 * $i + 1]; $xj = $r[2 * $j]; $yj = $r[2 * $j + 1];
            if ((($yi > $lat) !== ($yj > $lat)) && ($lon < ($xj - $xi) * ($lat - $yi) / (($yj - $yi) ?: 1e-12) + $xi)) { $in = !$in; } } }
        if ($in) { return $z['id']; }
    }
    return '';
}

/** GET gp_owc_family → {countries: [{cc, n, parts?: {région: n}}]} : les pays où la généalogie a des événements (par les coordonnées du lieu, sinon par son pays écrit).
 *  Seulement des nombres, lus sur l'ordinateur ; rien ne part sur Internet. */
function owc_family(PDO $pdo): array
{
    $count = []; $regions = [];
    $ix = json_decode((string) @file_get_contents(APP_ROOT . '/assets/data/geo/communes-monde.json'), true);
    $split = []; foreach ((array) ($ix['countries'] ?? []) as $e) { if (!empty($e['parts']) && isset($e['c'])) { $split[(string) $e['c']] = true; } } // pays découpés par région (États-Unis…)
    $st = $pdo->query('SELECT p.latitude AS lat, p.longitude AS lon, p.country AS country, count(*) AS n FROM events e JOIN places p ON p.id = e.place_id GROUP BY p.id');
    foreach ($st as $r) {
        $cc = '';
        if ($r['lat'] !== null && $r['lon'] !== null && is_numeric($r['lat']) && is_numeric($r['lon']) && ((float) $r['lat'] != 0.0 || (float) $r['lon'] != 0.0)) { $cc = owc_country_at((float) $r['lon'], (float) $r['lat']); }
        if ($cc === '') { $cc = owc_country_of_name((string) $r['country']); }
        if ($cc !== '') { $count[$cc] = ($count[$cc] ?? 0) + (int) $r['n'];
            if (isset($split[$cc]) && $r['lat'] !== null && $r['lon'] !== null) { $reg = owc_region_at($cc, (float) $r['lon'], (float) $r['lat']); if ($reg !== '') { $regions[$cc][$reg] = ($regions[$cc][$reg] ?? 0) + (int) $r['n']; } } }
    }
    arsort($count);
    $out = []; foreach ($count as $cc => $n) { $out[] = ['cc' => $cc, 'n' => $n] + (isset($regions[$cc]) ? ['parts' => $regions[$cc]] : []); }
    return ['countries' => $out];
}
