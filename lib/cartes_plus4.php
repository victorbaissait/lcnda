<?php
declare(strict_types=1);

/**
 * LCNDA — 🗺️ Cartes en plus, vague 4 : les données des six cartes de Graphiques → Cartes (assets/js/heritage-diagram-cartes-plus4.js).
 *
 *   GET cartes_plus4&what=marriages  💍 chaque couple : le lieu de l'époux et celui de l'épouse (naissance, et domicile avant le mariage)
 *   GET cartes_plus4&what=places     ⏱ les lieux de la famille (combien d'événements, de quand à quand) et le lieu de naissance de départ
 *   GET cartes_plus4&what=events     🎞 / 🏛 les événements situés et datés (naissances, mariages, décès, domiciles)
 *   GET cartes_plus4&what=certainty  🛡 chaque événement situé et la solidité de ses sources (prouvé, probable, supposé, sans source, réfuté)
 *   GET cartes_plus4&what=flows      ➰ d'où à où : le lieu de naissance, puis le lieu du décès (ou le dernier domicile)
 *
 * Lecture seule. Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche confidentielle (filtré ici,
 * côté serveur). Rien de nouveau en base. Aucun appel en ligne. Essais : tests/test-diagramme-cartes-plus4.js.
 */

require_once __DIR__ . '/cartes_plus2.php';

const CP4_BIRTH = ['BIRT', 'CHR', 'BAPM'];
const CP4_DEATH = ['DEAT', 'BURI', 'CREM'];
const CP4_RESI = ['RESI', 'CENS'];
const CP4_LEVELS = ['proved', 'probable', 'supposed', 'unsourced', 'refuted'];

/** le groupe de personnes demandé (toute la base : null) */
function cp4_only(PDO $pdo, array $q): ?array
{
    return cp2_pop($pdo, cp2_pick($q, 'pop', ['all', 'anc', 'pat', 'mat', 'desc'], 'all'), cp2_int($q, 'root', 0, 0, PHP_INT_MAX), 0);
}

/** la naissance (sinon le baptême) et les domiciles datés de chaque personne : [naissance id => [lieu, année]], [id => [[lieu, année]…]] */
function cp4_birth_resi(PDO $pdo): array
{
    $birth = []; $resi = [];
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), array_merge(CP4_BIRTH, CP4_RESI)));
    foreach ($pdo->query("SELECT e.person_id AS pid, e.place_id, e.year, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL AND t.gedcom_tag IN ($in) ORDER BY t.gedcom_tag='BIRT' DESC, e.id") as $r) {
        $pid = (int) $r['pid']; $y = $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null;
        if (in_array($r['tag'], CP4_RESI, true)) { $resi[$pid][] = [(int) $r['place_id'], $y]; }
        elseif (!isset($birth[$pid])) { $birth[$pid] = [(int) $r['place_id'], $y]; }
    }
    return [$birth, $resi];
}

/** 💍 les mariages : [famille, année, lieu du mariage, époux, sa naissance, son domicile avant, épouse, sa naissance, son domicile avant] */
function cp4_marriages(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $only = cp4_only($pdo, $q);
    [$birth, $resi] = cp4_birth_resi($pdo);
    $gender = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $p) { $gender[(int) $p['id']] = (string) $p['gender']; }
    // le domicile connu juste avant le mariage (au plus 15 ans avant, jamais après)
    $before = static function (int $pid, ?int $y) use ($resi): ?int {
        if ($y === null) { return null; }
        $best = null; foreach ($resi[$pid] ?? [] as [$pl, $ry]) { if ($ry === null || $ry > $y || $ry < $y - 15) { continue; } if ($best === null || $ry > $best[1]) { $best = [$pl, $ry]; } }
        return $best[0] ?? null;
    };
    $rows = []; $skipped = 0; $seen = [];
    $sql = "SELECT f.id AS fid, f.partner1_id AS a, f.partner2_id AS b, e.year, e.place_id FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag='MARR' AND f.partner1_id IS NOT NULL AND f.partner2_id IS NOT NULL ORDER BY e.year IS NULL, e.year, e.id";
    foreach ($pdo->query($sql) as $r) {
        $fid = (int) $r['fid']; if (isset($seen[$fid])) { continue; } $seen[$fid] = true;
        [$a, $b] = [(int) $r['a'], (int) $r['b']];
        if (isset($hidden[$a]) || isset($hidden[$b])) { $skipped++; continue; } // un vivant ou une fiche confidentielle : le couple entier reste caché
        if ($only !== null && !isset($only[$a]) && !isset($only[$b])) { continue; }
        if (($gender[$a] ?? '') === 'female' && ($gender[$b] ?? '') !== 'female') { [$a, $b] = [$b, $a]; } // l'époux d'abord
        $y = $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null;
        $rows[] = [$fid, $y, $r['place_id'] !== null ? (int) $r['place_id'] : null, $a, $birth[$a][0] ?? null, $before($a, $y), $b, $birth[$b][0] ?? null, $before($b, $y)];
        if (count($rows) >= 20000) { break; }
    }
    $ids = []; foreach ($rows as $r) { foreach ([2, 4, 5, 7, 8] as $k) { if ($r[$k]) { $ids[] = $r[$k]; } } }
    $places = cp_places($pdo, $ids);
    return ['rows' => $rows, 'places' => $places, 'people' => cp_people($pdo, array_merge(array_column($rows, 3), array_column($rows, 6))), 'hidden_couples' => $skipped,
        'unplaced' => cp2_unplaced($pdo, $ids, $places)];
}

/** ⏱ les lieux de la famille : [lieu, événements, personnes, première année, dernière année] et le lieu de naissance de la personne de départ */
function cp4_places(PDO $pdo, array $q): array
{
    $only = cp4_only($pdo, $q);
    $ev = cp4_ev($pdo, 'all', $only);
    $by = [];
    foreach ($ev as [$pid, $pl, $y]) {
        $x = &$by[$pl]; $x ??= [$pl, 0, [], null, null];
        $x[1]++; $x[2][$pid] = true; if ($y !== null) { $x[3] = $x[3] === null ? $y : min($x[3], $y); $x[4] = $x[4] === null ? $y : max($x[4], $y); }
        unset($x);
    }
    $rows = array_map(static fn($x) => [$x[0], $x[1], count($x[2]), $x[3], $x[4]], array_values($by));
    usort($rows, static fn($a, $b) => $b[1] <=> $a[1]);
    $root = cp2_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX)); $origin = null;
    if ($root['id'] && $root['shown']) { [$birth] = cp4_birth_resi($pdo); $origin = $birth[$root['id']][0] ?? null; }
    $ids = array_merge(array_column($rows, 0), $origin ? [$origin] : []);
    $places = cp_places($pdo, $ids);
    return ['rows' => array_slice($rows, 0, 3000), 'origin' => $origin, 'places' => $places, 'unplaced' => cp2_unplaced($pdo, $ids, $places)];
}

/** les événements situés des fiches montrables : [[personne, lieu, année, balise]] — un événement de couple seulement si les deux
 *  partenaires se montrent (le mariage d'un vivant n'apparaît pas, même sous le nom de l'autre) */
function cp4_ev(PDO $pdo, string $ev, ?array $only, int $max = 40000): array
{
    $tags = CP_EV_GROUPS[$ev] ?? array_merge(...array_values(CP_EV_GROUPS));
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags));
    $hidden = cp_hidden($pdo); $out = [];
    $sql = "SELECT e.person_id AS pid, NULL AS p2, e.place_id, e.year, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL
        UNION ALL SELECT f.partner1_id, f.partner2_id, e.place_id, e.year, t.gedcom_tag FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE e.person_id IS NULL AND t.gedcom_tag IN ($in) AND e.place_id IS NOT NULL";
    foreach ($pdo->query($sql) as $r) {
        $who = array_values(array_filter([(int) $r['pid'], (int) $r['p2']]));
        if (!$who || array_filter($who, static fn($p) => isset($hidden[$p]))) { continue; }
        $y = $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null;
        foreach ($who as $p) { if ($only === null || isset($only[$p])) { $out[] = [$p, (int) $r['place_id'], $y, (string) $r['tag']]; } }
        if (count($out) >= $max) { break; }
    }
    return $out;
}

/** 🎞 🏛 les événements situés : [personne, lieu, année, balise] */
function cp4_events(PDO $pdo, array $q): array
{
    $only = cp4_only($pdo, $q);
    $ev = cp2_pick($q, 'ev', ['all', 'births', 'deaths', 'marriages', 'residences'], 'all');
    $rows = cp4_ev($pdo, $ev, $only);
    $places = cp_places($pdo, array_column($rows, 1));
    return ['rows' => $rows, 'places' => $places, 'people' => cp_people($pdo, array_column($rows, 0)), 'unplaced' => cp2_unplaced($pdo, array_column($rows, 1), $places)];
}

/** 🛡 la solidité d'un événement : dossier de preuve, sinon ses citations (qualité GEDCOM 0 à 3), sinon la fiabilité notée sur l'événement */
function cp4_level(?string $case, array $quals, string $conf): array
{
    if ($case !== null) {
        $lvl = ['proved' => 'proved', 'probable' => 'probable', 'possible' => 'supposed', 'refuted' => 'refuted'][$case] ?? null;
        if ($lvl) { return [$lvl, 'case']; }
    }
    $lvl = 'unsourced'; $why = 'none';
    if ($quals) {
        $best = -1; foreach ($quals as $qq) { $v = $qq === null ? 3 : $qq; $best = max($best, $v); } // une citation sans note de qualité : l'acte lui-même
        [$lvl, $why] = $best >= 3 ? ['proved', 'cited'] : ($best === 2 ? ['probable', 'cited_q2'] : ['supposed', 'low_quality']);
    } elseif ($conf === 'certain' || $conf === 'deduced') { [$lvl, $why] = ['probable', 'conf_' . $conf]; }
    elseif ($conf === 'estimated') { [$lvl, $why] = ['supposed', 'conf_estimated']; }
    if ($conf === 'doubt' && in_array($lvl, ['proved', 'probable'], true)) { [$lvl, $why] = ['supposed', 'doubt']; } // marqué « doute » : au mieux supposé
    return [$lvl, $why];
}

/** 🛡 les événements situés et leur solidité : [événement, lieu, année, balise, niveau, pourquoi, personne] */
function cp4_certainty(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $only = cp4_only($pdo, $q);
    $quals = [];
    foreach ($pdo->query("SELECT entity_id, quality FROM source_links WHERE entity_type='event'") as $r) { $v = trim((string) $r['quality']); $quals[(int) $r['entity_id']][] = preg_match('/^[0-3]$/', $v) ? (int) $v : null; }
    $cases = [];
    try { foreach ($pdo->query("SELECT event_id, certainty FROM proof_cases WHERE deleted_at='' AND event_id IS NOT NULL AND certainty<>'tocheck' ORDER BY updated_at, id") as $r) { $cases[(int) $r['event_id']] = (string) $r['certainty']; } } catch (Throwable $_) {} // pas encore de dossiers de preuve
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = [(int) $f['partner1_id'], (int) $f['partner2_id']]; }
    $rows = []; $counts = array_fill_keys(CP4_LEVELS, 0);
    foreach ($pdo->query("SELECT e.id, e.person_id, e.family_id, e.place_id, e.year, e.fact_confidence, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.place_id IS NOT NULL") as $r) {
        $who = $r['person_id'] !== null ? [(int) $r['person_id']] : array_values(array_filter($fam[(int) $r['family_id']] ?? []));
        if (!$who || array_filter($who, static fn($p) => isset($hidden[$p]))) { continue; } // un vivant ou une fiche confidentielle dans l'événement : pas compté
        if ($only !== null && !array_filter($who, static fn($p) => isset($only[$p]))) { continue; }
        $eid = (int) $r['id'];
        [$lvl, $why] = cp4_level($cases[$eid] ?? null, $quals[$eid] ?? [], (string) $r['fact_confidence']);
        $rows[] = [$eid, (int) $r['place_id'], $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null, (string) $r['tag'], $lvl, $why, $who[0]];
        $counts[$lvl]++;
        if (count($rows) >= 40000) { break; }
    }
    $places = cp_places($pdo, array_column($rows, 1));
    return ['rows' => $rows, 'counts' => $counts, 'places' => $places, 'people' => cp_people($pdo, array_column($rows, 6)), 'unplaced' => cp2_unplaced($pdo, array_column($rows, 1), $places)];
}

/** ➰ d'où à où : [personne, lieu de naissance, lieu d'arrivée, année de naissance, année d'arrivée] */
function cp4_flows(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $only = cp4_only($pdo, $q);
    $to = cp2_pick($q, 'to', ['death', 'last'], 'death');
    [$birth, $resi] = cp4_birth_resi($pdo);
    $death = [];
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), CP4_DEATH));
    foreach ($pdo->query("SELECT e.person_id AS pid, e.place_id, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.place_id IS NOT NULL AND t.gedcom_tag IN ($in) ORDER BY t.gedcom_tag='DEAT' DESC, e.id") as $r) {
        $death[(int) $r['pid']] ??= [(int) $r['place_id'], $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null];
    }
    $rows = [];
    foreach ($birth as $pid => [$bp, $by]) {
        if (isset($hidden[$pid]) || ($only !== null && !isset($only[$pid]))) { continue; }
        $end = $death[$pid] ?? null;
        if ($to === 'last' || !$end) { // le dernier domicile daté, s'il est plus tard
            $last = null; foreach ($resi[$pid] ?? [] as [$rp, $ry]) { if ($ry !== null && ($last === null || $ry > $last[1])) { $last = [$rp, $ry]; } }
            if ($last && (!$end || $to === 'last')) { $end = $last; }
        }
        if (!$end) { continue; }
        $rows[] = [$pid, $bp, $end[0], $by, $end[1]];
        if (count($rows) >= 40000) { break; }
    }
    $ids = array_merge(array_column($rows, 1), array_column($rows, 2));
    $places = cp_places($pdo, $ids);
    return ['rows' => $rows, 'places' => $places, 'people' => cp_people($pdo, array_column($rows, 0)), 'unplaced' => cp2_unplaced($pdo, $ids, $places)];
}

/** le point d'entrée : api.php?action=cartes_plus4 */
function cp4_data(PDO $pdo, array $q): array
{
    if (function_exists('cp_crit_request')) { cp_crit_request($q); } // « ＋ Ajouter un critère » (dg_rules) : les autres personnes écartées comme des fiches cachées
    return match ((string) ($q['what'] ?? '')) {
        'marriages' => cp4_marriages($pdo, $q),
        'places' => cp4_places($pdo, $q),
        'events' => cp4_events($pdo, $q),
        'certainty' => cp4_certainty($pdo, $q),
        'flows' => cp4_flows($pdo, $q),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
