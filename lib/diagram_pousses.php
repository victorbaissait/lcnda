<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 🌱 Diagrammes « pousses » (assets/js/heritage-diagram-pousses.js) : ce que le navigateur ne peut pas lire tout seul.
 * Même route que le lot 17 : GET api.php?action=diagram_lot17&what=ppmeteo (lib/diagram_lot17.php appelle diagram_pousses_data).
 *  - ppmeteo&lat=…&lon=…&mode=days|years|normals[&year=…][&from=…&to=…] : la station 🌦 Météo d'autrefois la plus proche d'un lieu
 *      days    : chaque jour d'une année (température moyenne, minimale, maximale, pluie) — spirale des températures ;
 *      years   : la température moyenne de chaque année de la station (années assez complètes) — bandes du climat ;
 *      normals : par mois, température moyenne et pluie totale moyennes sur les années from..to — climatogramme.
 *    Packs absents : installed=false (le navigateur le dit, et propose le tableau ou l'exemple). Les packs n'ont pas la direction du vent.
 * Lecture seule, bornée ; aucune personne n'est lue (seulement un point et des années) ; rien en ligne.
 */

const DPP_WHAT = ['ppmeteo'];

/** la station la plus proche (toutes années), à 60 km au plus */
function dpp_station(float $lat, float $lon): ?array
{
    $st = meteo_near_stations($lat, $lon, null, 0, 60.0, true);
    foreach ($st as $s) { if ($s['km'] <= 60.0) { return $s; } }
    return null;
}

/** les jours d'une année d'une station : [[jour (0 = 1er janvier), t, tn, tx, rr], …] */
function dpp_days(array $s, int $y): array
{
    $b = meteo_block($s['file'], 'daily', (int) $s['id'], $y); if (!$b) { return []; }
    $out = [];
    for ($i = 0; $i < $b['n']; $i++) {
        $r = meteo_row($b, $i); if (!$r) { continue; }
        $t = $r['t'] ?? (isset($r['tn'], $r['tx']) ? round(($r['tn'] + $r['tx']) / 2, 1) : null);
        if ($t === null && !isset($r['rr'])) { continue; }
        $out[] = [$i, $t, $r['tn'] ?? null, $r['tx'] ?? null, $r['rr'] ?? null];
    }
    return $out;
}

function diagram_pousses_data(PDO $pdo, string $what, array $q): array
{
    if (!in_array($what, DPP_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    foreach (['lat', 'lon'] as $k) { if (!preg_match('/^-?\d{1,3}(\.\d{1,8})?$/', (string) ($q[$k] ?? ''))) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } }
    foreach (['year', 'from', 'to'] as $k) { if (($q[$k] ?? '') !== '' && !preg_match('/^\d{4}$/', (string) $q[$k])) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } }
    $mode = (string) ($q['mode'] ?? 'days');
    if (!in_array($mode, ['days', 'years', 'normals'], true)) { throw new LcndaBadInput('Valeur incorrecte : mode.'); }
    $lat = (float) $q['lat']; $lon = (float) $q['lon'];
    if (abs($lat) > 90 || abs($lon) > 180) { throw new LcndaBadInput('Valeur incorrecte : lat.'); }
    require_once __DIR__ . '/meteo.php';
    if (!meteo_files()) { return ['installed' => false, 'rows' => []]; }
    $s = dpp_station($lat, $lon);
    if (!$s) { return ['installed' => true, 'station' => null, 'rows' => []]; }
    $y0 = max(1600, (int) ($s['debut'] ?? 1850)); $y1 = min((int) date_ici('Y'), (int) ($s['fin'] ?? date_ici('Y')));
    $info = ['name' => meteo_short_name((string) $s['nom']), 'km' => round((float) $s['km'], 1), 'from' => $y0, 'to' => $y1, 'source' => (string) ($s['source'] ?? '')];
    $rows = [];
    if ($mode === 'days') {
        $y = (int) ($q['year'] ?? 0) ?: $y1; $y = max($y0, min($y1, $y));
        foreach (dpp_days($s, $y) as $d) { $rows[] = ['day' => $d[0], 't' => $d[1], 'tn' => $d[2], 'tx' => $d[3], 'rr' => $d[4]]; }
        return ['installed' => true, 'station' => $info, 'year' => $y, 'rows' => $rows];
    }
    if ($mode === 'years') {
        for ($y = max($y0, $y1 - 299); $y <= $y1; $y++) {
            $t = array_values(array_filter(array_column(dpp_days($s, $y), 1), static fn($v) => $v !== null));
            if (count($t) >= 300) { $rows[] = ['year' => $y, 't' => round(array_sum($t) / count($t), 2)]; }
        }
        return ['installed' => true, 'station' => $info, 'rows' => $rows];
    }
    $to = (int) ($q['to'] ?? 0) ?: $y1; $to = max($y0, min($y1, $to)); $from = (int) ($q['from'] ?? 0) ?: $to - 29; $from = max($y0, min($to, $from));
    $T = array_fill(1, 12, []); $P = array_fill(1, 12, []);
    for ($y = $from; $y <= $to; $y++) {
        $mt = array_fill(1, 12, []); $mp = array_fill(1, 12, []);
        foreach (dpp_days($s, $y) as $d) { $m = (int) (new DateTimeImmutable("$y-01-01"))->modify('+' . $d[0] . ' days')->format('n'); if ($d[1] !== null) { $mt[$m][] = $d[1]; } if ($d[4] !== null) { $mp[$m][] = $d[4]; } }
        for ($m = 1; $m <= 12; $m++) {
            if (count($mt[$m]) >= 20) { $T[$m][] = array_sum($mt[$m]) / count($mt[$m]); }
            if (count($mp[$m]) >= 20) { $P[$m][] = array_sum($mp[$m]) * 30.4 / count($mp[$m]); }
        }
    }
    for ($m = 1; $m <= 12; $m++) {
        $rows[] = ['month' => $m, 'temp' => $T[$m] ? round(array_sum($T[$m]) / count($T[$m]), 1) : null, 'rain' => $P[$m] ? round(array_sum($P[$m]) / count($P[$m]), 0) : null];
    }
    return ['installed' => true, 'station' => $info, 'from' => $from, 'to' => $to, 'rows' => $rows];
}
