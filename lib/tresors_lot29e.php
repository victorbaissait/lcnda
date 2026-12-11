<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 29 (groupe E, « comprendre leur vie » ; écran : assets/js/heritage-tresors-lot29e.js) : ce que ces trésors lisent
 * en plus dans la base, en une fois. Lecture seule, rien ne part sur Internet.
 *
 *   GET api.php?action=tresor29e&what=life → {
 *       signed: [{p, y, s}]                       ✍️ a signé (1) ou non (0) son acte de mariage (events.signed1 / signed2)
 *       census: [{p, y, place, addr, occ, employer, pos, head}]  🏠 les lignes de recensement des fiches (le chef du ménage nommé
 *                                                  seulement si sa fiche est montrable, ou s'il n'a pas de fiche)
 *       placements: [{p, kind, label, inst, y1, y2, place, lat, lon, origin, olat, olon, nurse, nurse_id, wage, outcome}]  🍼 les
 *                                                  enfants placés (nourrice, hospice, recueilli…) : Listes → Enfants placés
 *       relations: [{p, o, oname, type, y1, y2, place}]  🤝 son réseau (tuteur, nourrice, maître, employeur, maître d'apprentissage…)
 *       crises: [{from, to, cat, title, desc, src, url, fr, places: [id]}]  🌩 les crises de « Épidémies, guerres, hivers terribles »
 *                                                  (assets/data/monde-autour.json + les miennes), avec les lieux de l'arbre qu'elles touchent
 *   }
 * Jamais une fiche vivante, confidentielle ou cachée au partage (t28b_hidden) : ni ses lignes, ni son nom chez les autres.
 */

require_once __DIR__ . '/tresors_lot28b.php'; // t28b_hidden, t28b_table
require_once __DIR__ . '/monde_autour.php';   // historical_crises, world_events_bundled
require_once __DIR__ . '/heritage_more.php';  // crisis_in_scope

function t29e_cols(PDO $pdo, string $t): array
{
    return t28b_table($pdo, $t) ? array_column($pdo->query('PRAGMA table_info(' . $t . ')')->fetchAll(), 'name') : [];
}

function t29e_year(string $s): ?int
{
    return preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $s, $m) ? (int) $m[1] : null;
}

function t29e_name(PDO $pdo, int $id): string
{
    static $memo = [];
    if (!isset($memo[$id])) {
        $s = $pdo->prepare('SELECT first_name, last_name FROM persons WHERE id=?'); $s->execute([$id]); $r = $s->fetch();
        $memo[$id] = $r ? trim(preg_replace('/\s+/', ' ', $r['first_name'] . ' ' . $r['last_name'])) : '';
    }
    return $memo[$id];
}

/** ✍️ a-t-il signé son acte de mariage ? */
function t29e_signed(PDO $pdo, array $hid): array
{
    $cols = t29e_cols($pdo, 'events'); if (!in_array('signed1', $cols, true)) { return []; }
    $out = [];
    $q = $pdo->query("SELECT e.year, e.sort_date, e.signed1, e.signed2, f.partner1_id, f.partner2_id FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id
        WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND (e.signed1 IS NOT NULL OR e.signed2 IS NOT NULL)");
    foreach ($q as $r) {
        $y = $r['year'] !== null ? (int) $r['year'] : t29e_year((string) $r['sort_date']);
        foreach ([['partner1_id', 'signed1'], ['partner2_id', 'signed2']] as [$pc, $sc]) {
            $p = (int) $r[$pc]; if ($p <= 0 || isset($hid[$p]) || $r[$sc] === null) { continue; }
            $out[] = ['p' => $p, 'y' => $y, 's' => (int) $r[$sc] ? 1 : 0];
        }
    }
    return $out;
}

/** 🏠 les recensements */
function t29e_census(PDO $pdo, array $hid): array
{
    if (!t28b_table($pdo, 'census_members') || !t28b_table($pdo, 'census_records')) { return []; }
    $heads = [];
    foreach ($pdo->query('SELECT census_id, person_id, display_name FROM census_members WHERE is_primary=1 ORDER BY id') as $h) {
        $pid = (int) $h['person_id'];
        if (isset($heads[(int) $h['census_id']])) { continue; }
        $heads[(int) $h['census_id']] = $pid ? (isset($hid[$pid]) ? '' : t29e_name($pdo, $pid)) : mb_substr(trim((string) $h['display_name']), 0, 80);
    }
    $out = [];
    foreach ($pdo->query('SELECT m.census_id, m.person_id, m.occupation, m.employer, m.household_position, m.is_primary, r.year, r.place_id, r.address FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id IS NOT NULL ORDER BY r.year, m.id') as $r) {
        $p = (int) $r['person_id']; if ($p <= 0 || isset($hid[$p])) { continue; }
        $out[] = ['p' => $p, 'y' => (int) $r['year'], 'place' => $r['place_id'] !== null ? (int) $r['place_id'] : null, 'addr' => mb_substr((string) $r['address'], 0, 120),
            'occ' => mb_substr(trim((string) $r['occupation']), 0, 80), 'employer' => mb_substr(trim((string) $r['employer']), 0, 80), 'pos' => mb_substr(trim((string) $r['household_position']), 0, 60),
            'head' => (int) $r['is_primary'] ? '' : ($heads[(int) $r['census_id']] ?? '')];
        if (count($out) >= 5000) { break; }
    }
    return $out;
}

/** 🍼 les enfants placés (nourrice, hospice, recueilli…) */
function t29e_placements(PDO $pdo, array $hid): array
{
    if (!t28b_table($pdo, 'child_placements')) { return []; }
    $labels = defined('PLACEMENT_KINDS') ? PLACEMENT_KINDS : [];
    $out = [];
    foreach ($pdo->query('SELECT * FROM child_placements ORDER BY COALESCE(start_year, 9999), id') as $r) {
        $p = (int) $r['person_id']; if ($p <= 0 || isset($hid[$p])) { continue; }
        $nid = (int) ($r['nurse_person_id'] ?? 0); if ($nid && isset($hid[$nid])) { $nid = 0; }
        $num = static fn($v) => $v !== null && $v !== '' ? (float) $v : null;
        $out[] = ['p' => $p, 'kind' => (string) $r['kind'], 'label' => (string) ($labels[$r['kind']] ?? $r['kind']), 'inst' => mb_substr((string) $r['institution'], 0, 120),
            'y1' => $r['start_year'] !== null ? (int) $r['start_year'] : t29e_year((string) $r['start_date']), 'y2' => $r['end_year'] !== null ? (int) $r['end_year'] : t29e_year((string) $r['end_date']),
            'place' => mb_substr((string) $r['place_text'], 0, 120), 'lat' => $num($r['lat']), 'lon' => $num($r['lon']), 'origin' => mb_substr((string) $r['origin_text'], 0, 120), 'olat' => $num($r['origin_lat']), 'olon' => $num($r['origin_lon']),
            'nurse' => $nid ? t29e_name($pdo, $nid) : ((int) ($r['nurse_person_id'] ?? 0) ? '' : mb_substr((string) $r['nurse_name'], 0, 80)), 'nurse_id' => $nid ?: null,
            'wage' => mb_substr((string) $r['wage_text'], 0, 80), 'outcome' => mb_substr((string) $r['outcome'], 0, 120)];
    }
    return $out;
}

/** 🤝 le réseau : protection et travail */
function t29e_relations(PDO $pdo, array $hid): array
{
    if (!t28b_table($pdo, 'person_relations')) { return []; }
    $out = [];
    $q = $pdo->query("SELECT person_id, other_id, other_name, rel_type, year_from, year_to, date_from, date_to, place_id FROM person_relations
        WHERE rel_type IN ('tuteur','pupille','nourrice','nourrisson','maitre','domestique','employeur','employe','maitre_apprentissage','apprenti') ORDER BY id");
    foreach ($q as $r) {
        $p = (int) $r['person_id']; if ($p <= 0 || isset($hid[$p])) { continue; }
        $o = (int) $r['other_id']; $oname = '';
        if ($o) { if (isset($hid[$o])) { $o = 0; } else { $oname = t29e_name($pdo, $o); } } else { $oname = mb_substr(trim((string) $r['other_name']), 0, 80); }
        $out[] = ['p' => $p, 'o' => $o ?: null, 'oname' => $oname, 'type' => (string) $r['rel_type'], 'y1' => $r['year_from'] !== null ? (int) $r['year_from'] : t29e_year((string) $r['date_from']),
            'y2' => $r['year_to'] !== null ? (int) $r['year_to'] : t29e_year((string) $r['date_to']), 'place' => $r['place_id'] !== null ? (int) $r['place_id'] : null];
    }
    return $out;
}

/** 🌩 les crises, et les lieux de l'arbre (ceux des fiches montrables) qu'elles touchent */
function t29e_crises(PDO $pdo, array $hid): array
{
    $used = [];
    foreach ($pdo->query('SELECT DISTINCT e.place_id, e.person_id FROM events e WHERE e.place_id IS NOT NULL') as $r) {
        if ($r['person_id'] !== null && isset($hid[(int) $r['person_id']])) { continue; }
        $used[(int) $r['place_id']] = true;
    }
    $places = [];
    if ($used) {
        foreach ($pdo->query('SELECT * FROM places') as $r) { if (isset($used[(int) $r['id']])) { $places[(int) $r['id']] = $r; } }
    }
    $out = [];
    foreach (historical_crises($pdo) as $c) {
        [$from, $to, $cat, $title, $scope, $desc] = $c; $src = $c[7] ?? [];
        $fr = $scope === 'France'; $in = [];
        if (!$fr) { foreach ($places as $id => $pl) { try { if (crisis_in_scope($scope, $pl)) { $in[] = $id; } } catch (Throwable $_) {} } }
        else { foreach ($places as $id => $pl) { if (in_array(mb_strtolower((string) ($pl['country'] ?? 'france')), ['france', ''], true)) { $in[] = $id; } } }
        $out[] = ['from' => (int) $from, 'to' => (int) $to, 'cat' => (string) $cat, 'title' => (string) $title, 'desc' => mb_substr((string) $desc, 0, 400), 'src' => (string) ($src['src'] ?? ''), 'url' => (string) ($src['url'] ?? ''),
            'fr' => $fr, 'places' => $in, 'own' => (bool) ($c[6] ?? false)];
    }
    return $out;
}

function t29e_life(PDO $pdo): array
{
    $hid = t28b_hidden($pdo);
    return ['signed' => t29e_signed($pdo, $hid), 'census' => t29e_census($pdo, $hid), 'placements' => t29e_placements($pdo, $hid),
        'relations' => t29e_relations($pdo, $hid), 'crises' => t29e_crises($pdo, $hid)];
}

function tresor29e_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor29e') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'life' => t29e_life($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
