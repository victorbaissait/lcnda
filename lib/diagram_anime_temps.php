<?php
declare(strict_types=1);

/**
 * LCNDA — 📅 Diagrammes animés 1 à 10 : la base, année par année (assets/js/heritage-diagram-anime-temps.js).
 * GET api.php?action=diagram_epoques&what=… (+ le groupe et la période communs : dg_*, lib/diagram_options.php ; gender=male|female)
 *  - ages_death, ages_marriage : une ligne par personne {year (naissance ; mariage), value, group (sexe)} ;
 *  - lives       : {year (naissance), age, group (sexe)}, pour la courbe de survie ;
 *  - firstnames, surnames, birthplaces (année de naissance), occupations (naissance + 30, ou la date du métier), causes (décès) : {year, label, value} ;
 *  - months      : naissances, mariages, décès, une ligne par année et par mois {year, month, value, serie} ;
 *  - villages    : les mariages entre les lieux de naissance des époux {year, from, to, value} ;
 *  - links       : témoins, parrains… {year ('' : acte sans date), a, b, kind}.
 * → {rows, total, undated, capped?}. Tout part dans des images, des vidéos ou un site : JAMAIS un vivant ni une fiche confidentielle, même pour
 *   compter (df_hidden_people, les règles de l'export à partager), et sans moyen de le demander autrement. Lecture seule, requêtes bornées.
 */

require_once __DIR__ . '/diagram_appcount.php'; // dac_people, dac_marriages, dac_occupations ; dchf_*, dgo_*
require_once __DIR__ . '/dates_feter.php';      // df_hidden_people
if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }

const DAT_WHAT = ['ages_death', 'ages_marriage', 'lives', 'firstnames', 'surnames', 'birthplaces', 'occupations', 'causes', 'months', 'villages', 'links'];
const DAT_MAX = 20000;

function diagram_epoques(PDO $pdo, array $q): array
{
    $what = is_scalar($q['what'] ?? null) ? (string) $q['what'] : '';
    if (!in_array($what, DAT_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    $gender = is_scalar($q['gender'] ?? null) ? (string) $q['gender'] : '';
    if (!in_array($gender, ['', 'male', 'female'], true)) { throw new LcndaBadInput('Sexe inconnu.'); }
    dgo_request($q);
    $hidden = df_hidden_people($pdo); $grp = dgo_restrict($pdo, null);
    $all = array_diff_key(dac_people($pdo), $hidden);
    $in = static fn(int $id): bool => isset($all[$id]) && ($grp === null || isset($grp[$id])) && ($gender === '' || $all[$id]['g'] === $gender);
    $sex = static fn(string $g): string => $g === 'male' ? 'Hommes' : ($g === 'female' ? 'Femmes' : 'Inconnu');
    $rows = []; $undated = 0; $total = 0; $capped = null;

    if ($what === 'ages_death' || $what === 'lives') {
        $capped = (int) date('Y') - 100; // les vivants ne sont pas comptés : après cette année de naissance, il ne resterait que ceux qui sont morts jeunes
        foreach ($all as $id => $p) {
            if (!$in($id) || !$p['d']) { continue; }
            if (!$p['b']) { $undated++; continue; }
            if ($p['b'][0] > $capped || !dgo_year_ok($p['b'][0])) { continue; }
            $age = dchf_age($p['b'], $p['d']); if ($age === null) { continue; }
            $rows[] = $what === 'lives' ? ['year' => $p['b'][0], 'age' => $age, 'group' => $sex($p['g'])] : ['year' => $p['b'][0], 'value' => $age, 'group' => $sex($p['g'])];
        }
        $total = count($rows);
    } elseif ($what === 'ages_marriage') {
        foreach (dac_marriages($pdo) as $m) {
            if (isset($hidden[$m['p1']]) || isset($hidden[$m['p2']])) { continue; } // un mariage où figure une personne cachée : pas compté
            if (!$m['d']) { $undated++; continue; }
            if (!dgo_year_ok($m['d'][0])) { continue; }
            foreach ([$m['p1'], $m['p2']] as $id) {
                if (!$id || !$in($id) || !$all[$id]['b']) { continue; }
                $age = dchf_age($all[$id]['b'], $m['d']); if ($age === null || $age < 10 || $age > 100) { continue; }
                $rows[] = ['year' => $m['d'][0], 'value' => $age, 'group' => $sex($all[$id]['g'])];
            }
        }
        $total = count($rows);
    } elseif (in_array($what, ['firstnames', 'surnames', 'birthplaces', 'occupations', 'causes'], true)) {
        $places = [];
        if ($what === 'birthplaces') { foreach ($pdo->query('SELECT id, name FROM places') as $r) { $places[(int) $r['id']] = mb_substr(trim(explode(',', (string) $r['name'])[0]), 0, 60); } }
        $occ = $what === 'occupations' ? dat_occupations($pdo) : [];
        $agg = []; $sum = []; $name = [];
        foreach ($all as $id => $p) {
            if (!$in($id)) { continue; }
            $y = $p['b'][0] ?? null; $v = '';
            if ($what === 'firstnames') { $v = dchf_first_given($p['first']); }
            elseif ($what === 'surnames') { $v = mb_strtoupper(trim($p['last'])); }
            elseif ($what === 'birthplaces') { $v = $places[$p['bp']] ?? ''; }
            elseif ($what === 'causes') { $v = $p['cause'] === '' ? '' : mb_strtoupper(mb_substr($p['cause'], 0, 1)) . mb_substr($p['cause'], 1, 59); $y = $p['d'][0] ?? null; }
            else { $v = $p['occ']; $y = $occ[$id] ?? ($y === null ? null : $y + 30); }
            if ($v === '') { continue; }
            if ($y === null) { $undated++; continue; }
            if (!dgo_year_ok($y)) { continue; }
            $k = mb_strtolower($v); $name[$k] ??= $v; $agg[$k][$y] = ($agg[$k][$y] ?? 0) + 1; $sum[$k] = ($sum[$k] ?? 0) + 1; $total++;
        }
        arsort($sum); $top = dat_int($q, 'top', 60, 3, 200); $n = 0; $rest = [];
        foreach (array_keys($sum) as $k) {
            $k = (string) $k;
            if ($n++ < $top) { ksort($agg[$k]); foreach ($agg[$k] as $y => $c) { $rows[] = ['year' => $y, 'label' => $name[$k], 'value' => $c]; } }
            else { foreach ($agg[$k] as $y => $c) { $rest[$y] = ($rest[$y] ?? 0) + $c; } }
        }
        if ($rest && ($q['others'] ?? '1') !== '0') { ksort($rest); foreach ($rest as $y => $c) { $rows[] = ['year' => $y, 'label' => 'Autres', 'value' => $c]; } }
    } elseif ($what === 'months') {
        $agg = []; $add = static function (?array $d, string $s) use (&$agg, &$undated, &$total): void {
            if (!$d || $d[1] < 1 || $d[1] > 12) { $undated++; return; }
            if (!dgo_year_ok($d[0])) { return; }
            $k = $s . '|' . $d[0] . '|' . $d[1]; $agg[$k] = ($agg[$k] ?? 0) + 1; $total++;
        };
        foreach ($all as $id => $p) { if (!$in($id)) { continue; } if ($p['b']) { $add($p['b'], 'Naissances'); } if ($p['d']) { $add($p['d'], 'Décès'); } }
        foreach (dac_marriages($pdo) as $m) { if (isset($hidden[$m['p1']]) || isset($hidden[$m['p2']]) || !$m['d'] || (!$in($m['p1']) && !$in($m['p2']))) { continue; } $add($m['d'], 'Mariages'); }
        foreach ($agg as $k => $c) { [$s, $y, $mo] = explode('|', $k); $rows[] = ['year' => (int) $y, 'month' => (int) $mo, 'value' => $c, 'serie' => $s]; }
        usort($rows, static fn($a, $b) => [$a['year'], $a['month'], $a['serie']] <=> [$b['year'], $b['month'], $b['serie']]);
    } elseif ($what === 'villages') {
        $places = []; foreach ($pdo->query('SELECT id, name FROM places') as $r) { $places[(int) $r['id']] = mb_substr(trim(explode(',', (string) $r['name'])[0]), 0, 60); }
        $agg = [];
        foreach (dac_marriages($pdo) as $m) {
            if (!isset($all[$m['p1']], $all[$m['p2']]) || (!$in($m['p1']) && !$in($m['p2']))) { continue; } // les deux époux connus, aucun caché
            $a = $places[$all[$m['p1']]['bp']] ?? ''; $b = $places[$all[$m['p2']]['bp']] ?? ''; if ($a === '' || $b === '') { continue; }
            if (!$m['d']) { $undated++; continue; }
            if (!dgo_year_ok($m['d'][0])) { continue; }
            if (strcmp($a, $b) > 0) { [$a, $b] = [$b, $a]; }
            $k = sprintf('%05d', $m['d'][0]) . "\0" . $a . "\0" . $b; $agg[$k] = ($agg[$k] ?? 0) + 1; $total++;
        }
        ksort($agg, SORT_STRING); foreach ($agg as $k => $c) { [$y, $a, $b] = explode("\0", (string) $k); $rows[] = ['year' => (int) $y, 'from' => $a, 'to' => $b, 'value' => $c]; }
    } else { // links : témoins, parrains… de chaque acte
        $seen = []; $label = [];
        $nm = static function (int $id) use ($all, &$label): string { // deux homonymes : l'année de naissance, sinon un numéro d'ordre, jamais le numéro de fiche
            static $by = []; if (isset($label[$id])) { return $label[$id]; }
            $p = $all[$id]; $n = trim(trim($p['first']) . ' ' . $p['last']); if ($n === '') { $n = 'Sans nom'; }
            $t = $n; if (isset($by[mb_strtolower($t)]) && $p['b']) { $t = $n . ' (' . $p['b'][0] . ')'; } $i = 2; while (isset($by[mb_strtolower($t)])) { $t = $n . ' (' . $i++ . ')'; }
            $by[mb_strtolower($t)] = true; return $label[$id] = $t; };
        foreach ($pdo->query("SELECT ew.person_id AS w, e.person_id AS p, f.partner1_id AS f1, f.partner2_id AS f2, TRIM(COALESCE(ew.note,'')) AS note, e.sort_date, e.year
            FROM event_witnesses ew JOIN events e ON e.id=ew.event_id LEFT JOIN families f ON f.id=e.family_id ORDER BY e.year, ew.id LIMIT " . DAT_MAX) as $r) {
            $w = (int) $r['w']; if (!isset($all[$w]) || isset($hidden[(int) $r['p']]) || isset($hidden[(int) $r['f1']]) || isset($hidden[(int) $r['f2']])) { continue; }
            $d = dchf_date($r['sort_date'], $r['year']); if (!dgo_year_ok($d[0] ?? null)) { continue; }
            $role = dgn_witness_role((string) $r['note']);
            foreach (array_unique([(int) $r['p'], (int) $r['f1'], (int) $r['f2']]) as $o) {
                if (!$o || $o === $w || !isset($all[$o]) || (!$in($w) && !$in($o))) { continue; }
                $k = $w . '|' . $o . '|' . $role; if (isset($seen[$k])) { continue; } $seen[$k] = true; // le premier acte qui les relie
                if (!$d) { $undated++; }
                $rows[] = ['a' => $nm($w), 'b' => $nm($o), 'kind' => $role, 'year' => $d ? $d[0] : '']; $total++;
                if ($total >= 1200) { break 2; }
            }
        }
    }
    return ['what' => $what, 'rows' => array_slice($rows, 0, DAT_MAX), 'total' => $total, 'undated' => $undated] + ($capped !== null ? ['capped' => $capped] : []);
}

function dat_int(array $q, string $k, int $def, int $min, int $max): int
{
    $v = $q[$k] ?? ''; if (!is_scalar($v) || !preg_match('/^\d{1,6}$/', (string) $v)) { return $def; }
    return max($min, min($max, (int) $v));
}

/** la première date connue du métier de chacun */
function dat_occupations(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query("SELECT e.person_id, e.sort_date, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag='OCCU'") as $r) {
        $d = dchf_date($r['sort_date'], $r['year']); $id = (int) $r['person_id'];
        if ($d && (!isset($out[$id]) || $d[0] < $out[$id])) { $out[$id] = $d[0]; }
    }
    return $out;
}
