<?php
declare(strict_types=1);

/**
 * LCNDA — 🎞 Trois cartes animées (maquette approuvée : docs/design/animations-cartes.html) : les données serveur des scènes du Studio
 * d'animation et des diagrammes de assets/js/heritage-anim-cartes.js / heritage-diagram-cartes-anim.js.
 *
 *   GET anim_cartes&what=moves&mode=life|gen|both  🌠 « Traînées lumineuses » : les déplacements [lieu de départ, lieu d'arrivée, année, l|g]
 *                                                   (l : une vie, naissance → résidences → décès ; g : lieu de naissance d'un parent → celui de l'enfant) ;
 *   GET anim_cartes&what=homes                      🏡 « La famille s'installe » : les foyers [année, lieu, k|c|s (enfants, couple, seul),
 *                                                   lieu de naissance du 1er partenaire, du 2e, nombre d'enfants] ;
 *   GET anim_cartes&what=bar&by=occ|event|side|surname  📊 « De la carte à la barre » : les points [lieu, année, catégorie] et les catégories
 *                                                   [[clé, nom, couleur]] (occ : le grand secteur du métier du père, classement de lib/metiers_carte.php).
 *   Filtres communs (la « recette » de la scène, gardée avec elle) : pop=all|anc|pat|mat|desc, root=N, surname=NOM.
 *
 * Lecture seule (un GET n'écrit jamais). Jamais un vivant ni une fiche confidentielle : tout passe par cp_hidden() (lib/cartes_plus.php),
 * ni montré, ni compté ; aucun nom de personne, aucun numéro de fiche dans la réponse. Les animaux sont écartés. Aucun appel en ligne.
 * Essai : tests/test-anim-cartes.js.
 */

require_once __DIR__ . '/cartes_plus5.php';

const ACM_MAX = 20000;

/** l'année d'une date de cp5_date (« 1805 », « 1805-03-02 ») */
function acm_year($d): ?int
{
    if (!is_string($d) || !preg_match('/^(-?\d{1,4})/', $d, $m)) { return null; }
    $y = (int) $m[1];
    return $y > 0 && $y < 3000 ? $y : null;
}

/** le nom de famille replié (comparaison sans accents ni casse) */
function acm_fold(string $s): string
{
    return function_exists('cp_fold') ? cp_fold($s) : mb_strtoupper(trim($s));
}

/** les personnes montrables de la recette : id → [nom de famille, sexe] (vivants, confidentielles, animaux, hors population : absents) */
function acm_people(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo);
    $pop = cp2_pick($q, 'pop', ['all', 'anc', 'pat', 'mat', 'desc'], 'all');
    $only = $pop === 'all' ? null : cp2_pop($pdo, $pop, cp2_int($q, 'root', 0, 0, PHP_INT_MAX), 0);
    $sur = is_scalar($q['surname'] ?? null) ? acm_fold(mb_substr(trim((string) $q['surname']), 0, 60)) : '';
    $out = [];
    foreach ($pdo->query('SELECT id, last_name, gender FROM persons') as $p) {
        $id = (int) $p['id'];
        if (isset($hidden[$id]) || isset($animals[$id]) || ($only !== null && !isset($only[$id]))) { continue; }
        $ln = trim((string) $p['last_name']);
        if ($sur !== '' && acm_fold($ln) !== $sur) { continue; }
        $out[$id] = [$ln, $p['gender'] === 'female' ? 'f' : ($p['gender'] === 'male' ? 'm' : '')];
    }
    return $out;
}

/** les lieux qui servent : id → [nom, lat, lon] (sans position : absents) */
function acm_places(PDO $pdo, array $ids): array
{
    $out = [];
    foreach (cp_places($pdo, $ids) as $id => $p) { $out[(string) $id] = [$p[0], $p[2], $p[3]]; }
    return $out;
}

/** les parents (premier foyer où la personne est un enfant) : enfant → [père, mère] */
function acm_parents(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $g = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $p) { $g[(int) $p['id']] = (string) $p['gender']; }
    $out = [];
    foreach ($pdo->query("SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id ORDER BY fc.id") as $r) {
        $c = (int) $r['child_id']; if (isset($out[$c])) { continue; }
        $fa = 0; $mo = 0;
        foreach (array_filter([(int) $r['partner1_id'], (int) $r['partner2_id']]) as $x) { if (($g[$x] ?? '') === 'female') { $mo = $mo ?: $x; } else { $fa = $fa ?: $x; } }
        $out[$c] = [$fa, $mo];
    }
    return $memo = $out;
}

/** 🌠 les déplacements */
function acm_moves(PDO $pdo, array $q, array $ok): array
{
    $mode = cp2_pick($q, 'mode', ['both', 'life', 'gen'], 'both');
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']); $death = cp5_first($pdo, ['DEAT', 'BURI']);
    $rows = []; $total = 0;
    if ($mode !== 'gen') {
        $res = [];
        foreach (cp5_events($pdo, ['RESI', 'CENS']) as [$pid, $pl, $d]) { if (isset($ok[$pid]) && ($y = acm_year($d)) !== null) { $res[$pid][] = [$pl, $y]; } }
        foreach ($ok as $pid => $_) {
            $seq = [];
            if (!empty($birth[$pid][0]) && ($y = acm_year($birth[$pid][1])) !== null) { $seq[] = [(int) $birth[$pid][0], $y]; }
            $r = $res[$pid] ?? []; usort($r, static fn($a, $b) => $a[1] <=> $b[1]); foreach ($r as $x) { $seq[] = $x; }
            if (!empty($death[$pid][0]) && ($y = acm_year($death[$pid][1])) !== null) { $seq[] = [(int) $death[$pid][0], $y]; }
            for ($i = 1; $i < count($seq); $i++) {
                if ($seq[$i][0] === $seq[$i - 1][0] || $seq[$i][1] < $seq[$i - 1][1]) { continue; }
                $total++; if (count($rows) < ACM_MAX) { $rows[] = [$seq[$i - 1][0], $seq[$i][0], $seq[$i][1], 'l']; }
            }
        }
    }
    if ($mode !== 'life') {
        foreach (acm_parents($pdo) as $c => [$fa, $mo]) {
            if (!isset($ok[$c]) || empty($birth[$c][0]) || ($y = acm_year($birth[$c][1])) === null) { continue; }
            foreach ([$fa, $mo] as $par) {
                if (!$par || !isset($ok[$par]) || empty($birth[$par][0]) || (int) $birth[$par][0] === (int) $birth[$c][0]) { continue; }
                $total++; if (count($rows) < ACM_MAX) { $rows[] = [(int) $birth[$par][0], (int) $birth[$c][0], $y, 'g']; }
            }
        }
    }
    usort($rows, static fn($a, $b) => $a[2] <=> $b[2]);
    $places = acm_places($pdo, array_merge(array_column($rows, 0), array_column($rows, 1)));
    $rows = array_values(array_filter($rows, static fn($r) => isset($places[(string) $r[0]], $places[(string) $r[1]])));
    return ['rows' => $rows, 'places' => $places, 'total' => $total];
}

/** 🏡 les foyers, année après année */
function acm_homes(PDO $pdo, array $ok): array
{
    $hidden = cp_hidden($pdo); $animals = cp5_animals($pdo);
    $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']);
    $res = [];
    foreach (cp5_events($pdo, ['RESI', 'CENS']) as [$pid, $pl, $d]) { if (($y = acm_year($d)) !== null) { $res[$pid][] = [$pl, $y]; } }
    foreach ($res as &$r) { usort($r, static fn($a, $b) => $a[1] <=> $b[1]); } unset($r);
    $marr = [];
    foreach ($pdo->query("SELECT e.family_id AS fid, e.place_id, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.family_id IS NOT NULL AND t.gedcom_tag='MARR' ORDER BY e.id") as $r) {
        $marr[(int) $r['fid']] ??= [$r['place_id'] !== null ? (int) $r['place_id'] : 0, $r['year'] !== null && (int) $r['year'] > 0 ? (int) $r['year'] : null];
    }
    $kids = [];
    foreach ($pdo->query('SELECT family_id, child_id FROM family_children') as $r) { $kids[(int) $r['family_id']][] = (int) $r['child_id']; }
    $rows = []; $partner = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families ORDER BY id') as $f) {
        $fid = (int) $f['id']; $pp = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']]));
        foreach ($pp as $x) { $partner[$x] = true; }
        if (!$pp) { continue; }
        // un partenaire vivant, confidentiel ou animal : le foyer n'est pas montré du tout
        $bad = false; foreach ($pp as $x) { if (isset($hidden[$x]) || isset($animals[$x])) { $bad = true; } }
        if ($bad || !array_filter($pp, static fn($x) => isset($ok[$x]))) { continue; }
        $kk = array_values(array_filter($kids[$fid] ?? [], static fn($c) => !isset($hidden[$c]) && !isset($animals[$c])));
        $ky = array_values(array_filter(array_map(static fn($c) => acm_year($birth[$c][1] ?? null), $kk), static fn($y) => $y !== null));
        $year = $marr[$fid][1] ?? null;
        if ($year === null && $ky) { $year = min($ky) - 1; }
        if ($year === null) { foreach ($pp as $x) { if (!empty($res[$x])) { $year = $year === null ? $res[$x][0][1] : min($year, $res[$x][0][1]); } } }
        if ($year === null) { continue; }
        $place = 0;
        foreach ($pp as $x) { foreach ($res[$x] ?? [] as [$pl, $y]) { if ($y >= $year - 2) { $place = $pl; break 2; } } }
        if (!$place) { $place = (int) ($marr[$fid][0] ?? 0); }
        if (!$place) { foreach ($kk as $c) { if (!empty($birth[$c][0])) { $place = (int) $birth[$c][0]; break; } } }
        if (!$place) { continue; }
        $bp = array_map(static fn($x) => !empty($birth[$x][0]) ? (int) $birth[$x][0] : null, $pp);
        $rows[] = [$year, $place, $kk ? 'k' : (count($pp) === 2 ? 'c' : 's'), $bp[0] ?? null, $bp[1] ?? null, count($kk)];
        if (count($rows) >= ACM_MAX) { break; }
    }
    // les personnes seules : jamais en couple, une résidence connue
    foreach ($ok as $pid => $_) {
        if (isset($partner[$pid]) || empty($res[$pid]) || count($rows) >= ACM_MAX) { continue; }
        [$pl, $y] = $res[$pid][0];
        $rows[] = [$y, $pl, 's', !empty($birth[$pid][0]) ? (int) $birth[$pid][0] : null, null, 0];
    }
    usort($rows, static fn($a, $b) => $a[0] <=> $b[0]);
    $places = acm_places($pdo, array_merge(array_column($rows, 1), array_filter(array_column($rows, 3)), array_filter(array_column($rows, 4))));
    $rows = array_values(array_filter($rows, static fn($r) => isset($places[(string) $r[1]])));
    foreach ($rows as &$r) { foreach ([3, 4] as $k) { if ($r[$k] !== null && !isset($places[(string) $r[$k]])) { $r[$k] = null; } } } unset($r);
    return ['rows' => $rows, 'places' => $places, 'total' => count($rows)];
}

/** 📊 les points et leurs catégories */
function acm_bar(PDO $pdo, array $q, array $ok): array
{
    $by = cp2_pick($q, 'by', ['occ', 'event', 'side', 'surname'], 'occ');
    $rows = []; $cats = []; $total = 0;
    if ($by === 'event') {
        $groups = ['b' => ['Naissances', '#6dd07a', ['BIRT', 'CHR', 'BAPM']], 'm' => ['Mariages', '#f0a830', ['MARR']], 'r' => ['Résidences', '#5aa2ee', ['RESI', 'CENS']], 'd' => ['Décès', '#c9a0f0', ['DEAT', 'BURI']]];
        $tagCat = []; foreach ($groups as $k => $g) { foreach ($g[2] as $t) { $tagCat[$t] = $k; } $cats[] = [$k, $g[0], $g[1]]; }
        foreach (cp5_events($pdo, array_keys($tagCat)) as [$pid, $pl, $d, $tag]) {
            if (!isset($ok[$pid]) || ($y = acm_year($d)) === null) { continue; }
            $total++; if (count($rows) < ACM_MAX) { $rows[] = [$pl, $y, $tagCat[$tag] ?? 'b']; }
        }
    } else {
        $birth = cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']);
        $parents = $by === 'occ' ? acm_parents($pdo) : [];
        $sector = [];
        if ($by === 'occ') {
            require_once __DIR__ . '/metiers_carte.php';
            $fathers = []; foreach ($ok as $pid => $_) { $fa = $parents[$pid][0] ?? 0; if ($fa && isset($ok[$fa])) { $fathers[] = $fa; } }
            foreach (metiers_jobs_of($pdo, $fathers) as $fa => $jobs) { if ($jobs) { $sector[$fa] = (string) $jobs[0]['sector']; } }
            foreach (METIERS_SECTORS as $s) { $cats[] = [$s[0], $s[2], $s[3]]; }
            $cats[] = ['inconnu', 'Métier du père inconnu', '#6b6b6b'];
        }
        $pat = $mat = [];
        if ($by === 'side') {
            $root = cp2_int($q, 'root', 0, 0, PHP_INT_MAX);
            $pat = cp2_pop($pdo, 'pat', $root, 0) ?? []; $mat = cp2_pop($pdo, 'mat', $root, 0) ?? [];
            $cats = [['p', 'Côté du père', '#5aa2ee'], ['m', 'Côté de la mère', '#f0a830'], ['o', 'Ni l’un ni l’autre', '#8a8f99']];
        }
        $names = [];
        foreach ($ok as $pid => [$ln]) {
            if (empty($birth[$pid][0]) || ($y = acm_year($birth[$pid][1])) === null) { continue; }
            if ($by === 'occ') { $fa = $parents[$pid][0] ?? 0; $c = $fa && isset($ok[$fa]) ? ($sector[$fa] ?? 'inconnu') : 'inconnu'; }
            elseif ($by === 'side') { $c = isset($pat[$pid]) ? 'p' : (isset($mat[$pid]) ? 'm' : 'o'); }
            else { $c = mb_strtoupper(trim($ln)) ?: '?'; $names[$c] = true; }
            $total++; if (count($rows) < ACM_MAX) { $rows[] = [(int) $birth[$pid][0], $y, $c]; }
        }
        if ($by === 'surname') { foreach (array_keys($names) as $n) { $cats[] = [(string) $n, $n === '?' ? 'Sans nom' : (string) $n, '']; } }
    }
    $places = acm_places($pdo, array_column($rows, 0));
    $rows = array_values(array_filter($rows, static fn($r) => isset($places[(string) $r[0]])));
    return ['rows' => $rows, 'places' => $places, 'cats' => $cats, 'by' => $by, 'total' => $total];
}

function acm_data(PDO $pdo, array $q): array
{
    $what = cp2_pick($q, 'what', ['moves', 'homes', 'bar'], 'moves');
    $ok = acm_people($pdo, $q);
    $out = $what === 'moves' ? acm_moves($pdo, $q, $ok) : ($what === 'homes' ? acm_homes($pdo, $ok) : acm_bar($pdo, $q, $ok));
    return ['what' => $what] + $out;
}
