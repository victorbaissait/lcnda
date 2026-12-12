<?php
/**
 * 🗺️ Carte (flèches de flux) et 🌳 Arbre décoratif (mariage écrit sur le lien du couple) — lecture seule.
 *   v2b_flows($pdo, $mode)       : les déplacements comptés d'un lieu à un autre (lieux qui ont des coordonnées),
 *                                  sans aucun nom de personne ; fiches et événements confidentiels jamais comptés.
 *                                  mode = naissance_deces | naissance_mariage | parents_enfants
 *   v2b_marriages($pdo, $ids)    : le premier mariage de chaque couple dont les deux conjoints sont dans $ids (année, date, lieu).
 * Routes : api.php?action=v2b_flows&mode=… ; api.php?action=v2b_marriages&ids=1,2,3 (500 fiches au plus).
 * Essai : tests/test-outils-v2b.js
 */
declare(strict_types=1);

function v2b_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** les vivants et confidentiels parmi $ids ([id => true]), ou null si la liste ne peut pas être faite */
function v2b_hidden(PDO $pdo, array $ids): ?array
{
    try {
        if (!function_exists('cl_hidden_people')) { require_once __DIR__ . '/carte_libre.php'; }
        return cl_hidden_people($pdo, $ids);
    } catch (Throwable) { return null; }
}

function v2b_flows(PDO $pdo, string $mode): array
{
    $mode = in_array($mode, ['naissance_deces', 'naissance_mariage', 'parents_enfants'], true) ? $mode : 'naissance_deces';
    // le premier lieu situé de chaque sorte d'événement, par personne (fiches et événements confidentiels exclus)
    $first = static function (string $tags, bool $family = false) use ($pdo): array {
        $who = $family ? 'f.partner1_id, f.partner2_id' : 'e.person_id';
        $join = $family ? 'JOIN families f ON f.id=e.family_id' : '';
        $sql = "SELECT $who, pl.id AS pid, pl.name, pl.latitude AS lat, pl.longitude AS lon FROM events e JOIN event_types t ON t.id=e.event_type_id $join
                JOIN places pl ON pl.id=e.place_id
                WHERE t.gedcom_tag IN ($tags) AND COALESCE(e.is_private,0)=0 AND pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL AND pl.latitude<>'' AND pl.longitude<>''
                ORDER BY e.id";
        $out = [];
        foreach ($pdo->query($sql) as $r) {
            $ids = $family ? [(int) $r['partner1_id'], (int) $r['partner2_id']] : [(int) $r['person_id']];
            foreach ($ids as $id) { if ($id > 0 && !isset($out[$id])) { $out[$id] = ['id' => (int) $r['pid'], 'name' => (string) $r['name'], 'lat' => (float) $r['lat'], 'lon' => (float) $r['lon']]; } }
        }
        return $out;
    };
    $private = [];
    foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1') as $r) { $private[(int) $r['id']] = true; }
    // 🔒 consultation / invité du réseau : les vivants ne comptent pas non plus ; si la liste ne peut pas être faite, aucun flux
    if (v2b_kiosk()) {
        $hid = v2b_hidden($pdo, $pdo->query('SELECT id FROM persons')->fetchAll(PDO::FETCH_COLUMN));
        if ($hid === null) { return ['mode' => $mode, 'flows' => []]; }
        $private += $hid;
    }
    $birth = $first("'BIRT','CHR','BAPM'");
    $pairs = [];
    $to = $mode === 'naissance_deces' ? $first("'DEAT','BURI'") : ($mode === 'naissance_mariage' ? $first("'MARR','MRCI','MRRE'", true) : []);
    if ($mode !== 'parents_enfants') { foreach ($birth as $id => $b) { if (isset($to[$id]) && !isset($private[$id])) { $pairs[] = [$b, $to[$id]]; } } }
    else {
        foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id') as $r) {
            $c = (int) $r['child_id']; if (!isset($birth[$c]) || isset($private[$c])) { continue; }
            foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p > 0 && isset($birth[$p]) && !isset($private[$p])) { $pairs[] = [$birth[$p], $birth[$c]]; break; } }
        }
    }
    $flows = [];
    foreach ($pairs as [$a, $b]) {
        if ($a['id'] === $b['id']) { continue; }
        $key = $a['id'] . '>' . $b['id'];
        $flows[$key] ??= ['from' => $a, 'to' => $b, 'n' => 0];
        $flows[$key]['n']++;
    }
    usort($flows, static fn($x, $y) => $y['n'] <=> $x['n']);
    return ['mode' => $mode, 'flows' => array_slice(array_values($flows), 0, 400)];
}

function v2b_marriages(PDO $pdo, string $idsCsv): array
{
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $idsCsv)), static fn($v) => $v > 0))), 0, 500);
    if (!$ids) { return ['couples' => []]; }
    // 🔒 une fiche confidentielle n'a pas de mariage écrit ; en consultation / invité du réseau, un vivant non plus (fail-closed)
    $skip = [];
    foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1 AND id IN (' . implode(',', $ids) . ')') as $r) { $skip[(int) $r['id']] = true; }
    if (v2b_kiosk()) { $hid = v2b_hidden($pdo, $ids); if ($hid === null) { return ['couples' => []]; } $skip += $hid; }
    $ids = array_values(array_filter($ids, static fn($i) => !isset($skip[$i])));
    if (!$ids) { return ['couples' => []]; }
    $in = implode(',', $ids);
    $sql = "SELECT f.partner1_id AS a, f.partner2_id AS b, e.date_text, e.year, pl.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id
            JOIN families f ON f.id=e.family_id LEFT JOIN places pl ON pl.id=e.place_id
            WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND COALESCE(e.is_private,0)=0 AND f.partner1_id IN ($in) AND f.partner2_id IN ($in)
            ORDER BY CASE t.gedcom_tag WHEN 'MARR' THEN 0 ELSE 1 END, e.id";
    $out = [];
    foreach ($pdo->query($sql) as $r) {
        $a = (int) $r['a']; $b = (int) $r['b']; $key = min($a, $b) . '-' . max($a, $b);
        if (isset($out[$key])) { continue; }
        $out[$key] = ['a' => $a, 'b' => $b, 'date' => mb_substr((string) ($r['date_text'] ?? ''), 0, 60), 'year' => $r['year'] !== null ? (int) $r['year'] : null, 'place' => mb_substr((string) ($r['place'] ?? ''), 0, 80)];
    }
    return ['couples' => array_values($out)];
}
