<?php
/* LCNDA — 🏙 Villes affichées sur les cartes (assets/js/heritage-villes-carte.js) : « Les lieux de ma famille ».
 * Ce sont des lieux, pas des personnes : un lieu est donné s'il sert au moins à une fiche qu'on peut montrer.
 *  · jamais un lieu qui n'apparaît que par une fiche confidentielle (is_private) ;
 *  · invités (appareils du réseau) et mode consultation : seulement les lieux des fiches visibles (ni confidentielles ni vivantes).
 * Lecture seule (GET) : rien n'est écrit en base. */
declare(strict_types=1);

function vc_readonly(): bool
{
    return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && (bool) lan_device());
}

/** les fiches qu'on ne montre pas ici : confidentielles toujours ; et vivantes pour les invités et la consultation */
function vc_hidden(PDO $pdo, bool $ro): array
{
    $h = [];
    $sql = $ro ? "SELECT id FROM persons WHERE COALESCE(is_private,0)=1 OR living_status='living'" : 'SELECT id FROM persons WHERE COALESCE(is_private,0)=1';
    foreach ($pdo->query($sql) as $r) { $h[(int) $r['id']] = true; }
    return $h;
}

/** [{n, lat, lon, k}] : les lieux de l'arbre avec des coordonnées, k = combien d'événements visibles s'y passent (les plus cités d'abord) */
function vc_family_places(PDO $pdo): array
{
    $ro = vc_readonly();
    $hidden = vc_hidden($pdo, $ro);
    $partners = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $r) { $partners[(int) $r['id']] = array_values(array_filter([(int) $r['partner1_id'], (int) $r['partner2_id']])); }
    $count = [];
    $st = $pdo->query('SELECT e.place_id, e.scope, e.person_id, e.family_id FROM events e JOIN places p ON p.id=e.place_id WHERE e.place_id IS NOT NULL AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL');
    foreach ($st as $r) {
        $who = $r['scope'] === 'family' ? ($partners[(int) $r['family_id']] ?? []) : ($r['person_id'] ? [(int) $r['person_id']] : []);
        if (!$who) { continue; }
        $ok = false; foreach ($who as $p) { if (!isset($hidden[$p])) { $ok = true; break; } }
        if ($ok) { $pl = (int) $r['place_id']; $count[$pl] = ($count[$pl] ?? 0) + 1; }
    }
    $st->closeCursor();
    if (!$count) { return ['places' => [], 'ro' => $ro]; }
    $out = [];
    foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL') as $r) {
        $id = (int) $r['id']; if (!isset($count[$id])) { continue; }
        $lat = (float) $r['latitude']; $lon = (float) $r['longitude'];
        if (abs($lat) > 90 || abs($lon) > 180 || ($lat == 0.0 && $lon == 0.0)) { continue; }
        $name = trim((string) $r['name']); if ($name === '') { continue; }
        $out[] = ['n' => mb_substr(explode(',', $name)[0], 0, 80), 'full' => mb_substr($name, 0, 160), 'lat' => round($lat, 5), 'lon' => round($lon, 5), 'k' => $count[$id]];
    }
    usort($out, static fn($a, $b) => $b['k'] <=> $a['k']);
    return ['places' => array_slice($out, 0, 5000), 'ro' => $ro];
}
