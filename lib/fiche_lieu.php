<?php
declare(strict_types=1);

/**
 * 📍 Fiche d'un lieu : « Qui est né, s'est marié, est mort ici » + la frise (assets/js/app-fiche-lieu.js).
 * Complète la Monographie de commune (Graphiques → Lieux, app-graphiques.js / heritage-monographie-plus.js), qui ne
 * montre que 100 actes à plat : ici, toutes les personnes du lieu, rangées par sorte d'événement, avec l'année.
 * Mode consultation (et appareil invité) : jamais un vivant, une fiche confidentielle ni un événement confidentiel.
 * Actions : GET flieu_people&place_id=N → {place, groups: {births, marriages, deaths}, counts, span: [min, max]} ; GET flieu_place&place_id=N → {place}
 */

const FLIEU_TAGS = [
    'births' => ['BIRT', 'CHR', 'BAPM'],
    'marriages' => ['MARR', 'MARC', 'ENGA', 'MARB', 'MARL', 'MARS'],
    'deaths' => ['DEAT', 'BURI', 'CREM'],
];
const FLIEU_MAX = 5000;

function flieu_dispatch(PDO $pdo, string $action, bool $isWrite, array $data): never
{
    if ($isWrite || !in_array($action, ['flieu_people', 'flieu_place'], true)) { json_response(['error' => 'Action inconnue'], 400); }
    try { json_response($action === 'flieu_place' ? ['place' => flieu_place($pdo, safe_int($_GET['place_id'] ?? 0))] : flieu_people($pdo, safe_int($_GET['place_id'] ?? 0))); }
    catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 422); }
}

/** le lieu seul (nom, département…) : pour ouvrir sa fiche depuis un nom cliqué */
function flieu_place(PDO $pdo, int $placeId): array
{
    if ($placeId <= 0) { throw new LcndaBadInput('Choisis un lieu.'); }
    $st = $pdo->prepare('SELECT id, name, county, state, country FROM places WHERE id=?');
    $st->execute([$placeId]);
    $place = $st->fetch(PDO::FETCH_ASSOC);
    if (!$place) { throw new LcndaBadInput('Ce lieu n’existe plus.'); }
    return ['id' => (int) $place['id'], 'name' => (string) $place['name'], 'county' => (string) ($place['county'] ?? ''), 'state' => (string) ($place['state'] ?? ''), 'country' => (string) ($place['country'] ?? '')];
}

function flieu_people(PDO $pdo, int $placeId): array
{
    $place = flieu_place($pdo, $placeId);
    $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $pcols = array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $ecols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    $kind = in_array('kind', $pcols, true);
    $epriv = in_array('is_private', $ecols, true) ? 'COALESCE(e.is_private,0)' : '0';
    $tags = array_merge(...array_values(FLIEU_TAGS));
    $in = implode(',', array_fill(0, count($tags), '?'));
    $sql = "SELECT e.id, e.person_id, e.family_id, e.date_text, e.year, t.gedcom_tag, t.label AS type_label, $epriv AS ep,
            f.partner1_id, f.partner2_id
        FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN families f ON f.id=e.family_id
        WHERE e.place_id=? AND t.gedcom_tag IN ($in)
        ORDER BY CASE WHEN e.year IS NULL THEN 1 ELSE 0 END, e.year, e.id LIMIT " . (FLIEU_MAX + 1);
    $q = $pdo->prepare($sql);
    $q->execute([$placeId, ...$tags]);
    $rows = $q->fetchAll(PDO::FETCH_ASSOC);
    $more = count($rows) > FLIEU_MAX;
    $rows = array_slice($rows, 0, FLIEU_MAX);
    $ids = [];
    foreach ($rows as $r) { foreach (['person_id', 'partner1_id', 'partner2_id'] as $k) { if ((int) $r[$k]) { $ids[(int) $r[$k]] = true; } } }
    $people = [];
    foreach (array_chunk(array_keys($ids), 400) as $chunk) {
        $ps = $pdo->prepare('SELECT id, first_name, last_name, gender, living_status, COALESCE(is_private,0) AS pv' . ($kind ? ", COALESCE(kind,'human') AS kind" : ", 'human' AS kind")
            . ' FROM persons WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')');
        $ps->execute($chunk);
        foreach ($ps as $p) { $people[(int) $p['id']] = $p; }
    }
    $hidden = static fn(array $p) => $kiosk && ((string) $p['living_status'] === 'living' || (int) $p['pv'] === 1);
    $who = static function (int $id) use ($people, $hidden): ?array {
        $p = $people[$id] ?? null;
        if (!$p || $p['kind'] === 'animal' || $hidden($p)) { return null; }
        $nm = trim(trim((string) $p['first_name']) . ' ' . trim((string) $p['last_name']));
        return ['id' => $id, 'name' => $nm !== '' ? $nm : 'Personne sans nom', 'gender' => (string) $p['gender']];
    };
    $groups = ['births' => [], 'marriages' => [], 'deaths' => []];
    $min = null; $max = null;
    foreach ($rows as $r) {
        if ($kiosk && (int) $r['ep'] === 1) { continue; }
        $g = '';
        foreach (FLIEU_TAGS as $k => $list) { if (in_array((string) $r['gedcom_tag'], $list, true)) { $g = $k; break; } }
        if ($g === '') { continue; }
        $list = [];
        if ((int) $r['person_id']) { $w = $who((int) $r['person_id']); if ($w) { $list[] = $w; } }
        else { foreach (['partner1_id', 'partner2_id'] as $k) { if ((int) $r[$k]) { $w = $who((int) $r[$k]); if ($w) { $list[] = $w; } } } }
        if (!$list) { continue; }
        $y = $r['year'] !== null && $r['year'] !== '' ? (int) $r['year'] : null;
        if ($y !== null) { $min = $min === null ? $y : min($min, $y); $max = $max === null ? $y : max($max, $y); }
        $groups[$g][] = ['event_id' => (int) $r['id'], 'tag' => (string) $r['gedcom_tag'], 'type' => (string) $r['type_label'], 'date' => (string) ($r['date_text'] ?? ''), 'year' => $y, 'people' => $list];
    }
    return ['place' => $place,
        'groups' => $groups, 'counts' => array_map('count', $groups), 'span' => $min === null ? null : [$min, $max], 'more' => $more, 'kiosk' => $kiosk];
}
