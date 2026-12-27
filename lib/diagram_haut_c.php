<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 🛰 Diagrammes « vus d'en haut », lot C (assets/js/heritage-diagram-haut-c.js) : les deux demandes faites sur un clic.
 *   GET api.php?action=diagram_haut_c&what=maisons&lat=…&lon=…&m=…   les maisons d'un carré (IGN, BD TOPO, Licence Ouverte 2.0) : leur forme, leur sorte, leur année
 *       quand l'IGN la connaît → {ok, items: [[sorte, année ou 0, [lon, lat, lon, lat…]]…], all, plus (il y en avait trop : les 3 000 premières)}
 *       sortes : m maison, e église ou chapelle, a grange (bâtiment agricole), l dépendance ; m : la moitié du côté du carré, 100 à 1 200 m.
 *   GET api.php?action=diagram_haut_c&what=village&insee=19285         la place du village (sa mairie, Base Adresse Nationale), et non le milieu de la commune → {ok, lat, lon, name}
 * Ce qui part sur Internet : un carré (deux coins) ou un code de commune, jamais un nom de personne, ni une date. Rien en consultation 🔒 ni pour un invité.
 * Lecture seule : rien n'est écrit dans la base ; les réponses sont gardées dans le dossier de cache de « Voir son village » (lib/lot10_voir_village.php).
 * Essais : GENEALOGY_TEST=1 et un dossier de réponses (LCNDA_TEST_L10V_DIR : wfs-plan.json, LCNDA_TEST_CL_DIR : ban-village.json).
 */

require_once __DIR__ . '/lot10_voir_village.php';
require_once __DIR__ . '/carte_libre.php';

const DHC_MAX = 3000;       // maisons par demande
const DHC_POINTS = 400;     // points par maison

function dhc_data(PDO $pdo, array $q): array
{
    $what = (string) ($q['what'] ?? '');
    if (!in_array($what, ['maisons', 'village'], true)) { return ['ok' => false, 'message' => 'Inconnu.']; }
    if (cl_kiosk()) { return ['ok' => false, 'kiosk' => true, 'message' => i18n_t('Mode consultation : rien n’est envoyé à un site extérieur.')]; }
    try { return $what === 'maisons' ? dhc_maisons($q) : dhc_village($q); }
    catch (Throwable $e) { return ['ok' => false, 'message' => $e->getMessage()]; }
}

/** les maisons d'un carré autour d'un point, en France */
function dhc_maisons(array $q): array
{
    $pt = l10v_point($q);
    if (!$pt) { return ['ok' => false, 'message' => i18n_t('Les maisons ne sont connues qu’en France : vérifie la latitude et la longitude.')]; }
    $m = (int) (ceil(max(100, min(1200, safe_int($q['m'] ?? 400) ?: 400)) / 50) * 50); // par pas de 50 m : la même demande sert plusieurs fois
    $la = round($pt[0], 4); $lo = round($pt[1], 4);
    return l10v_cached('maisons', sprintf('plan:%.4f,%.4f,%d', $la, $lo, $m), static fn() => dhc_maisons_calc($la, $lo, $m + 20), !empty($q['fresh']));
}
function dhc_maisons_calc(float $lat, float $lon, int $m): array
{
    $dLat = $m / 111320; $dLon = $m / (111320 * cos(deg2rad($lat)));
    $j = l10v_http('wfs-plan.json', L10V_WFS . '?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=BDTOPO_V3:batiment&OUTPUTFORMAT=application/json&SRSNAME=CRS:84&COUNT=' . DHC_MAX
        . '&PROPERTYNAME=nature,usage_1,date_d_apparition,geometrie&BBOX=' . sprintf('%.6F,%.6F,%.6F,%.6F,CRS:84', $lon - $dLon, $lat - $dLat, $lon + $dLon, $lat + $dLat));
    $F = is_array($j['features'] ?? null) ? $j['features'] : []; $items = [];
    foreach (array_slice($F, 0, DHC_MAX) as $f) {
        $p = is_array($f['properties'] ?? null) ? $f['properties'] : []; $g = $f['geometry'] ?? null; $c = is_array($g['coordinates'] ?? null) ? $g['coordinates'] : null;
        if (!$c || !in_array($g['type'] ?? '', ['Polygon', 'MultiPolygon'], true)) { continue; }
        $nature = mb_strtolower((string) ($p['nature'] ?? '')); $usage = mb_strtolower((string) ($p['usage_1'] ?? ''));
        $k = preg_match('/[eé]glise|chapelle/u', $nature) ? 'e' : ($usage === 'agricole' ? 'a' : ($usage === 'annexe' ? 'l' : 'm'));
        $an = preg_match('/^(\d{4})/', (string) ($p['date_d_apparition'] ?? ''), $x) && (int) $x[1] >= 1000 && (int) $x[1] <= (int) date_ici('Y') ? (int) $x[1] : 0;
        foreach ($g['type'] === 'Polygon' ? [$c] : $c as $po) {
            $o = []; foreach (array_slice(is_array($po[0] ?? null) ? $po[0] : [], 0, DHC_POINTS) as $v) { if (is_array($v) && is_numeric($v[0] ?? null) && is_numeric($v[1] ?? null)) { $o[] = round((float) $v[0], 6); $o[] = round((float) $v[1], 6); } }
            if (count($o) >= 6) { $items[] = [$k, $an, $o]; }
        }
    }
    return ['ok' => true, 'items' => $items, 'all' => count($F), 'plus' => count($F) >= DHC_MAX, 'source' => ['label' => 'IGN, BD TOPO', 'licence' => 'Licence Ouverte 2.0', 'url' => 'https://www.data.gouv.fr/datasets/bd-topo-r']];
}

/** la place d'un village, par le code INSEE de sa commune */
function dhc_village(array $q): array
{
    $insee = strtoupper(trim((string) ($q['insee'] ?? '')));
    if (!preg_match('/^\d[\dAB]\d{3}$/', $insee)) { return ['ok' => false, 'message' => i18n_t('Commune inconnue.')]; }
    $key = 'village:' . $insee; $c = cl_cache_get($key);
    if ($c && (int) ($c['at'] ?? 0) > time() - CL_TTL['ban']) { return $c['data']; }
    $nom = (string) (cc_data('communes')['c'][$insee][0] ?? '');
    if (mb_strlen($nom) < 2) { return ['ok' => false, 'message' => i18n_t('Commune inconnue.')]; }
    $j = json_decode(cl_http('ban-village.json', CL_BAN . '?' . http_build_query(['q' => mb_strlen($nom) < 3 ? $nom . ' mairie' : $nom, 'index' => 'address', 'type' => 'municipality', 'citycode' => $insee, 'limit' => 1])), true);
    $f = $j['features'][0] ?? null; $g = $f['geometry']['coordinates'] ?? null;
    if (!is_array($g) || !is_numeric($g[0] ?? null) || !is_numeric($g[1] ?? null) || (string) ($f['properties']['citycode'] ?? $insee) !== $insee) { return ['ok' => false, 'message' => i18n_t('Village pas trouvé.')]; }
    $d = ['ok' => true, 'insee' => $insee, 'name' => $nom, 'lat' => round((float) $g[1], 6), 'lon' => round((float) $g[0], 6), 'source' => CL_BAN_SRC];
    cl_cache_put($key, $d);
    return $d;
}
