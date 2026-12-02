<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes en plus, vague 9 : les données des deux cartes de Graphiques → Cartes (assets/js/heritage-diagram-cartes-plus9.js).
 *
 *   GET cartes_plus9&what=origins  🚩 chaque personne : son lieu de naissance (pays d'origine) et les lieux où elle a vécu, s'est mariée, est morte
 *   GET cartes_plus9&what=life     🥾 « Itinéraire d'une vie » : les lieux d'une personne dans l'ordre des dates
 *   GET cartes_plus9&what=places   🥾 les lieux de la famille qui ont des coordonnées GPS (combien d'événements, de quand à quand)
 *   GET cartes_plus9&what=person   🥾 le nom d'une personne (pour relier un repère du parcours à une fiche)
 *   GET cartes_plus9&what=place    🥾 un lieu de la base : nom et coordonnées (pour relier un repère à un lieu)
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle (filtré ici,
 * côté serveur). Rien de nouveau en base. Aucun appel en ligne. Les parcours GPS importés ne passent jamais par ici : ils sont lus
 * dans le navigateur. Essais : tests/test-diagramme-cartes-plus9.js.
 */

require_once __DIR__ . '/cartes_plus2.php';

const CP9_BIRTH = ['BIRT', 'CHR', 'BAPM'];
const CP9_LIVED = ['RESI', 'CENS', 'DEAT', 'BURI', 'CREM', 'MARR', 'OCCU', 'NATU', 'IMMI', 'EMIG', 'PROP'];
const CP9_LIFE = ['BIRT', 'CHR', 'BAPM', 'RESI', 'CENS', 'OCCU', 'EDUC', 'GRAD', 'MARR', 'DIV', 'NATU', 'IMMI', 'EMIG', 'MILI', 'PROP', 'RETI', 'DEAT', 'BURI', 'CREM'];

/** les lieux : id => [nom, lat|null, lon|null, pays, région ou État, département ou comté] */
function cp9_places(PDO $pdo, array $ids): array
{
    $out = []; $ids = array_values(array_unique(array_filter(array_map('intval', $ids))));
    $cols = array_column($pdo->query('PRAGMA table_info(places)')->fetchAll(), 'name');
    $a4 = in_array('admin4_code', $cols, true); $cc = null;
    foreach (array_chunk($ids, 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, county, state, country, latitude, longitude' . ($a4 ? ', admin4_code' : '') . ' FROM places WHERE id IN (' . implode(',', $chunk) . ')') as $p) {
            $lat = is_numeric($p['latitude']) ? (float) $p['latitude'] : null; $lon = is_numeric($p['longitude']) ? (float) $p['longitude'] : null;
            if (($lat === null || $lon === null || ($lat == 0.0 && $lon == 0.0)) && $a4 && (string) $p['admin4_code'] !== '') {
                $cc ??= $pdo->prepare('SELECT centroid_lat, centroid_lon FROM commune_contours WHERE insee_code=?');
                try { $cc->execute([(string) $p['admin4_code']]); $c = $cc->fetch(); if ($c) { $lat = (float) $c['centroid_lat']; $lon = (float) $c['centroid_lon']; } } catch (Throwable $_) {}
            }
            if ($lat === null || $lon === null || abs($lat) > 90 || abs($lon) > 180 || ($lat == 0.0 && $lon == 0.0)) { $lat = null; $lon = null; }
            $out[(int) $p['id']] = [mb_substr(trim((string) $p['name']), 0, 100), $lat === null ? null : round($lat, 5), $lon === null ? null : round($lon, 5),
                mb_substr(trim((string) $p['country']), 0, 60), mb_substr(trim((string) $p['state']), 0, 60), mb_substr(trim((string) $p['county']), 0, 60)];
        }
    }
    return $out;
}

/** les personnes montrables du groupe demandé (toute la base, mes ancêtres, une branche) */
function cp9_people(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo);
    $only = cp2_pop($pdo, cp2_pick($q, 'pop', ['all', 'anc', 'pat', 'mat'], 'all'), cp2_int($q, 'root', 0, 0, PHP_INT_MAX), 0);
    $ids = $only !== null ? array_map('intval', array_keys($only)) : array_map('intval', $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN));
    return array_values(array_filter($ids, static fn($id) => $id > 0 && !isset($hidden[$id])));
}

/** 🚩 [personne, lieu de naissance, [lieux où elle a vécu, s'est mariée, est morte], [première année dans chacun]] */
function cp9_origins(PDO $pdo, array $q): array
{
    $ids = cp9_people($pdo, $q);
    $ev = cp2_events($pdo, array_merge(CP9_BIRTH, CP9_LIVED), $ids, 80000);
    $birth = []; $lived = [];
    foreach ($ev as [$pid, $pl, $y, $tag]) {
        if (in_array($tag, CP9_BIRTH, true)) { if (!isset($birth[$pid]) || $tag === 'BIRT') { $birth[$pid] = $pl; } }
        else { $old = $lived[$pid][$pl] ?? null; $lived[$pid][$pl] = $old === null ? $y : ($y === null ? $old : min($old, $y)); }
    }
    $rows = []; $pids = [];
    foreach ($lived as $pid => $pls) {
        if (!isset($birth[$pid])) { continue; } // sans lieu de naissance : pas de pays d'origine
        $rows[] = [$pid, $birth[$pid], array_slice(array_keys($pls), 0, 40), array_slice(array_values($pls), 0, 40)]; $pids[] = $pid; // [personne, naissance, lieux de vie, première année dans chacun]
        if (count($rows) >= 20000) { break; }
    }
    $pl = []; foreach ($rows as $r) { $pl[] = $r[1]; foreach ($r[2] as $x) { $pl[] = $x; } }
    return ['rows' => $rows, 'places' => cp9_places($pdo, $pl), 'people' => cp_people($pdo, $pids)];
}

/** 🥾 l'itinéraire d'une vie : [balise, date écrite, année, date de tri, lieu] dans l'ordre des dates */
function cp9_life(PDO $pdo, array $q): array
{
    $pid = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
    if (!$pid) { throw new RuntimeException('Choisis d’abord une personne.'); }
    if (isset(cp_hidden($pdo)[$pid])) { throw new RuntimeException('Cette personne est vivante ou confidentielle : son itinéraire n’est pas montré.'); }
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), CP9_LIFE));
    $sql = "SELECT t.gedcom_tag AS tag, e.date_text, e.year, e.sort_date, e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id=:p AND t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL
        UNION ALL SELECT t.gedcom_tag, e.date_text, e.year, e.sort_date, e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id
        WHERE (f.partner1_id=:p OR f.partner2_id=:p) AND t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL";
    $st = $pdo->prepare($sql); $st->execute([':p' => $pid]);
    $steps = [];
    foreach ($st->fetchAll() as $r) {
        $y = $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null;
        $steps[] = [(string) $r['tag'], mb_substr(trim((string) $r['date_text']), 0, 40), $y, mb_substr((string) ($r['sort_date'] ?? ''), 0, 10), (int) $r['place_id']];
    }
    $rank = static fn($t) => in_array($t, CP9_BIRTH, true) ? 0 : (in_array($t, ['DEAT', 'BURI', 'CREM'], true) ? 2 : 1);
    usort($steps, static function ($a, $b) use ($rank) {
        $ka = $a[3] !== '' ? $a[3] : ($a[2] !== null ? sprintf('%04d', $a[2]) : ''); $kb = $b[3] !== '' ? $b[3] : ($b[2] !== null ? sprintf('%04d', $b[2]) : '');
        if ($ka === '' || $kb === '') { return $rank($a[0]) <=> $rank($b[0]) ?: strcmp($kb, $ka); }
        return strcmp($ka, $kb) ?: $rank($a[0]) <=> $rank($b[0]);
    });
    $people = cp_people($pdo, [$pid]);
    return ['id' => $pid, 'name' => $people[$pid] ?? '', 'steps' => array_slice($steps, 0, 400), 'places' => cp9_places($pdo, array_column($steps, 4))];
}

/** 🥾 les lieux de la famille avec leurs coordonnées : [lieu, événements, première année, dernière année] */
function cp9_family_places(PDO $pdo, array $q): array
{
    $ev = cp2_events($pdo, CP9_LIFE, cp9_people($pdo, $q), 80000);
    $by = [];
    foreach ($ev as [, $pl, $y]) { $e = $by[$pl] ?? [$pl, 0, null, null]; $e[1]++; if ($y !== null) { $e[2] = $e[2] === null ? $y : min($e[2], $y); $e[3] = $e[3] === null ? $y : max($e[3], $y); } $by[$pl] = $e; }
    $places = cp9_places($pdo, array_keys($by));
    $rows = array_values(array_filter($by, static fn($e) => isset($places[$e[0]]) && $places[$e[0]][1] !== null));
    usort($rows, static fn($a, $b) => $b[1] <=> $a[1]);
    $rows = array_slice($rows, 0, 3000);
    $keep = []; foreach ($rows as $r) { $keep[$r[0]] = $places[$r[0]]; }
    return ['rows' => $rows, 'places' => $keep, 'unplaced' => count($by) - count($rows)];
}

function cp9_data(PDO $pdo, array $q): array
{
    return match ((string) ($q['what'] ?? '')) {
        'origins' => cp9_origins($pdo, $q),
        'life' => cp9_life($pdo, $q),
        'places' => cp9_family_places($pdo, $q),
        'person' => (static function () use ($pdo, $q) {
            $id = cp2_int($q, 'id', 0, 0, PHP_INT_MAX);
            if (!$id || isset(cp_hidden($pdo)[$id])) { throw new RuntimeException('Cette personne est vivante ou confidentielle : elle n’est pas reliée.'); }
            $n = cp_people($pdo, [$id])[$id] ?? ''; if ($n === '') { throw new RuntimeException('Personne introuvable.'); }
            return ['id' => $id, 'name' => $n];
        })(),
        'place' => (static function () use ($pdo, $q) {
            $id = cp2_int($q, 'id', 0, 0, PHP_INT_MAX); $p = cp9_places($pdo, [$id])[$id] ?? null;
            if (!$p) { throw new RuntimeException('Lieu introuvable.'); }
            return ['id' => $id, 'name' => $p[0], 'lat' => $p[1], 'lon' => $p[2]];
        })(),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
