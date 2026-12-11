<?php
declare(strict_types=1);

/*
 * 🧩 Sortes de champs « 📍 Lieux » (23 à 26) : réglages et valeurs nettoyés côté serveur
 * (le pendant de assets/js/heritage-champs-lieux.js ; registre : lib/champs_plus.php).
 *   23 address   : une adresse placée sur la carte   {street, place, lat, lon, precise}
 *   24 gps       : des coordonnées GPS               {lat, lon, label}
 *   25 placedate : un lieu et une date                {place, lat, lon, date}
 *   26 trip      : un trajet A → B et sa distance     {a: {text, lat, lon}, b: {…}, mode, year}
 * Géocodage : seulement celui que l'app fait déjà, sans réseau (heritage_geocode : la base, puis les villes du monde livrées
 * avec l'app) — aucun nouveau service extérieur. Un point posé à la main (petite carte) garde ses coordonnées.
 */

const CPX_MODES = ['pied', 'cheval', 'diligence', 'riviere', 'mer', 'train']; // les moyens de LCNDA_CARTES_OUTILS (app-cartes-outils-core.js)

/** un lieu écrit + ses coordonnées (cherchées dans la base si elles manquent) */
function cpx_place(PDO $pdo, mixed $text, mixed $lat, mixed $lon, int $max = 200): array
{
    $t = champs_plus_txt($text, $max);
    $la = function_exists('h_coord') ? h_coord($lat, 90) : null; $lo = function_exists('h_coord') ? h_coord($lon, 180) : null;
    if ($la === null || $lo === null) { $la = null; $lo = null; }
    if ($t !== '' && $la === null && function_exists('heritage_geocode')) {
        try { $g = heritage_geocode($pdo, $t); if ($g) { $la = (float) $g['lat']; $lo = (float) $g['lon']; } } catch (Throwable $_) {}
    }
    return ['text' => $t, 'lat' => $t === '' && $la === null ? null : $la, 'lon' => $t === '' && $lo === null ? null : $lo];
}

/** distance à vol d'oiseau (km), comme LCNDA_CARTES_OUTILS.km */
function cpx_km(?float $la1, ?float $lo1, ?float $la2, ?float $lo2): ?float
{
    if ($la1 === null || $lo1 === null || $la2 === null || $lo2 === null) { return null; }
    $r = M_PI / 180; $h = sin(($la2 - $la1) * $r / 2) ** 2 + cos($la1 * $r) * cos($la2 * $r) * sin(($lo2 - $lo1) * $r / 2) ** 2;
    return 2 * 6371.0088 * asin(min(1, sqrt($h)));
}

$cpx_arr = static fn(mixed $v): array => is_array($v) ? $v : [];

/* 23 🏠 Adresse placée sur la carte */
champs_plus_register('address', [
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cpx_arr): array {
        $o = $cpx_arr($v); $precise = !empty($o['precise']);
        $p = cpx_place($pdo, $o['place'] ?? '', $o['lat'] ?? null, $o['lon'] ?? null); // le point posé à la main, ou celui du lieu choisi, sinon cherché dans la base
        return ['street' => champs_plus_txt($o['street'] ?? '', 200), 'place' => $p['text'], 'lat' => $p['lat'], 'lon' => $p['lon'], 'precise' => $precise && $p['lat'] !== null ? 1 : 0];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(', ', array_filter([(string) ($v['street'] ?? ''), (string) ($v['place'] ?? '')])) : '',
]);

/* 24 🎯 Coordonnées GPS */
champs_plus_register('gps', [
    'value' => static function (array $f, mixed $v) use ($cpx_arr): array {
        $o = $cpx_arr($v); $la = h_coord($o['lat'] ?? null, 90); $lo = h_coord($o['lon'] ?? null, 180);
        return $la === null || $lo === null ? ['lat' => null, 'lon' => null, 'label' => ''] : ['lat' => round($la, 6), 'lon' => round($lo, 6), 'label' => champs_plus_txt($o['label'] ?? '', 120)];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) && ($v['lat'] ?? null) !== null ? trim(sprintf('%.5f, %.5f', $v['lat'], $v['lon']) . (($v['label'] ?? '') !== '' ? ' (' . $v['label'] . ')' : '')) : '',
]);

/* 25 📍📅 Lieu + date */
champs_plus_register('placedate', [
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cpx_arr): array {
        $o = $cpx_arr($v); $p = cpx_place($pdo, $o['place'] ?? '', $o['lat'] ?? null, $o['lon'] ?? null);
        return ['place' => $p['text'], 'lat' => $p['lat'], 'lon' => $p['lon'], 'date' => champs_plus_txt($o['date'] ?? '', 60)];
    },
    'text' => static fn(array $f, mixed $v): string => is_array($v) ? implode(', ', array_filter([(string) ($v['place'] ?? ''), (string) ($v['date'] ?? '')])) : '',
]);

/* 26 🧭 Trajet A → B et sa distance */
champs_plus_register('trip', [
    'field' => static fn(array $f): array => ['mode' => in_array($f['mode'] ?? '', CPX_MODES, true) ? $f['mode'] : ''],
    'value' => static function (array $f, mixed $v, PDO $pdo) use ($cpx_arr): array {
        $o = $cpx_arr($v); $a = $cpx_arr($o['a'] ?? null); $b = $cpx_arr($o['b'] ?? null);
        $y = champs_plus_num($o['year'] ?? ''); $y = $y === null || abs($y) > 3000 ? '' : (int) $y;
        return ['a' => cpx_place($pdo, $a['text'] ?? '', $a['lat'] ?? null, $a['lon'] ?? null), 'b' => cpx_place($pdo, $b['text'] ?? '', $b['lat'] ?? null, $b['lon'] ?? null),
            'mode' => in_array($o['mode'] ?? '', CPX_MODES, true) ? $o['mode'] : '', 'year' => $y];
    },
    'text' => static function (array $f, mixed $v): string {
        if (!is_array($v) || (($v['a']['text'] ?? '') === '' && ($v['b']['text'] ?? '') === '')) { return ''; }
        $km = cpx_km($v['a']['lat'] ?? null, $v['a']['lon'] ?? null, $v['b']['lat'] ?? null, $v['b']['lon'] ?? null);
        return trim(($v['a']['text'] ?? '') . ' → ' . ($v['b']['text'] ?? '') . ($km !== null ? ' : ' . number_format($km, $km < 10 ? 1 : 0, ',', ' ') . ' km' : ''));
    },
]);
unset($cpx_arr);
