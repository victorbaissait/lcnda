<?php
declare(strict_types=1);

/**
 * LCNDA — 📅 Diagrammes animés 1 à 10 : la base, année par année (assets/js/heritage-diagram-anime-temps.js).
 * GET api.php?action=diagram_epoques&what=… (+ le groupe et la période communs : dg_*, lib/diagram_options.php ; gender=male|female)
 *  - ages_death, ages_marriage : une ligne par personne {year (naissance ; mariage), value, group (sexe), pid, pa (l'autre époux)} ;
 *  - lives       : {year (naissance), age, group (sexe), pid}, pour la courbe de survie ;
 *  - firstnames, surnames, birthplaces (année de naissance), occupations (naissance + 30, ou la date du métier), causes (décès) : {year, label, value} ;
 *  - months      : naissances, mariages, décès, une ligne par année et par mois {year, month, value, serie} ;
 *  - villages    : les mariages entre les lieux de naissance des époux {year, from, to, value} ;
 *  - links       : témoins, parrains… {year ('' : acte sans date), a, b, kind, pa, pb}.
 *  pid, pa, pb : les fiches, jamais écrites ; une fiche devenue confidentielle depuis sort de la vidéo (hide, heritage-diagram-anime-construit.js).
 * → {rows, total, undated, capped?, estimated? : métiers sans date, placés 30 ans après la naissance (écrit en bas du dessin) ;
 *   limited? : la liste s'arrête là ; of? : sur combien de liens (écrit aussi)}. Tout part dans des images, des vidéos ou un site : JAMAIS un vivant, une fiche, un acte ni un lieu confidentiels, même pour
 *   compter (df_hidden_people, les règles de l'export à partager), et sans moyen de le demander autrement. Lecture seule, requêtes bornées.
 */

require_once __DIR__ . '/diagram_appcount.php'; // dac_people, dac_marriages, dac_occupations ; dchf_*, dgo_*
require_once __DIR__ . '/dates_feter.php';      // df_hidden_people
if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
if (!function_exists('private_events_shadow')) { require_once __DIR__ . '/heritage_tools.php'; }
require_once __DIR__ . '/visibilite.php';

const DAT_WHAT = ['ages_death', 'ages_marriage', 'lives', 'firstnames', 'surnames', 'birthplaces', 'occupations', 'causes', 'months', 'villages', 'links'];
const DAT_MAX = 20000;
const DAT_LINKS = 1200;      // un réseau plus chargé ne se lit plus : dat_links_pick() choisit, et c'est dit en bas du dessin
const DAT_LINK_PEOPLE = 800; // comme graphOf() de heritage-diagram-genea.js

function diagram_epoques(PDO $pdo, array $q): array
{
    $what = is_scalar($q['what'] ?? null) ? (string) $q['what'] : '';
    if (!in_array($what, DAT_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    $gender = is_scalar($q['gender'] ?? null) ? (string) $q['gender'] : '';
    if (!in_array($gender, ['', 'male', 'female'], true)) { throw new LcndaBadInput('Sexe inconnu.'); }
    dgo_request($q);
    $hidden = df_hidden_people($pdo); // avant les vues : même un acte confidentiel dit si une personne est morte
    // 🔒 un acte ou un lieu confidentiel n'est ni nommé ni compté non plus : les vues temporaires de tous les exports (rien n'est écrit)
    if (!private_events_shadow($pdo) || !vis_shadow($pdo, true, true)) { throw new RuntimeException('Les éléments confidentiels n’ont pas pu être retirés : rien n’a été compté.'); }
    $grp = dgo_restrict($pdo, null);
    $all = array_diff_key(dac_people($pdo), $hidden);
    $in = static fn(int $id): bool => isset($all[$id]) && ($grp === null || isset($grp[$id])) && ($gender === '' || $all[$id]['g'] === $gender);
    $sex = static fn(string $g): string => $g === 'male' ? 'Hommes' : ($g === 'female' ? 'Femmes' : 'Inconnu');
    $rows = []; $undated = 0; $total = 0; $capped = null; $guess = []; $limited = null; $of = null;

    if ($what === 'ages_death' || $what === 'lives') {
        $capped = (int) date('Y') - 100; // les vivants ne sont pas comptés : après cette année de naissance, il ne resterait que ceux qui sont morts jeunes
        foreach ($all as $id => $p) {
            if (!$in($id) || !$p['d']) { continue; }
            if (!$p['b']) { $undated++; continue; }
            if ($p['b'][0] > $capped || !dgo_year_ok($p['b'][0])) { continue; }
            $age = dchf_age($p['b'], $p['d']); if ($age === null) { continue; }
            $rows[] = ['year' => $p['b'][0], $what === 'lives' ? 'age' : 'value' => $age, 'group' => $sex($p['g']), 'pid' => $id];
        }
        $total = count($rows);
    } elseif ($what === 'ages_marriage') {
        foreach (dac_marriages($pdo) as $m) {
            if (isset($hidden[$m['p1']]) || isset($hidden[$m['p2']])) { continue; } // un mariage où figure une personne cachée : pas compté
            if (!$m['d']) { $undated++; continue; }
            if (!dgo_year_ok($m['d'][0])) { continue; }
            foreach ([[$m['p1'], $m['p2']], [$m['p2'], $m['p1']]] as [$id, $mate]) {
                if (!$id || !$in($id) || !$all[$id]['b']) { continue; }
                $age = dchf_age($all[$id]['b'], $m['d']); if ($age === null || $age < 10 || $age > 100) { continue; }
                $rows[] = ['year' => $m['d'][0], 'value' => $age, 'group' => $sex($all[$id]['g']), 'pid' => $id] + ($mate ? ['pa' => $mate] : []);
            }
        }
        $total = count($rows);
    } elseif (in_array($what, ['firstnames', 'surnames', 'birthplaces', 'occupations', 'causes'], true)) {
        $places = [];
        if ($what === 'birthplaces') { foreach ($pdo->query('SELECT id, name FROM places') as $r) { $places[(int) $r['id']] = mb_substr(trim(explode(',', (string) $r['name'])[0]), 0, 60); } }
        $occ = $what === 'occupations' ? dat_occupations($pdo) : [];
        $agg = []; $sum = []; $name = []; $est = false;
        foreach ($all as $id => $p) {
            if (!$in($id)) { continue; }
            $y = $p['b'][0] ?? null; $v = '';
            if ($what === 'firstnames') { $v = dchf_first_given($p['first']); }
            elseif ($what === 'surnames') { $v = mb_strtoupper(trim($p['last'])); }
            elseif ($what === 'birthplaces') { $v = $places[$p['bp']] ?? ''; }
            elseif ($what === 'causes') { $v = $p['cause'] === '' ? '' : mb_strtoupper(mb_substr($p['cause'], 0, 1)) . mb_substr($p['cause'], 1, 59); $y = $p['d'][0] ?? null; }
            else { $v = $p['occ']; $est = !isset($occ[$id]) && $y !== null; $y = $occ[$id] ?? ($y === null ? null : $y + 30); }
            if ($v === '') { continue; }
            if ($y === null) { $undated++; continue; }
            if (!dgo_year_ok($y)) { continue; }
            $k = mb_strtolower($v); $name[$k] ??= $v; $agg[$k][$y] = ($agg[$k][$y] ?? 0) + 1; $sum[$k] = ($sum[$k] ?? 0) + 1; $total++;
            if ($what === 'occupations' && $est) { $guess[$k] = ($guess[$k] ?? 0) + 1; }
        }
        arsort($sum); $top = dat_int($q, 'top', 60, 3, 200); $n = 0; $rest = [];
        foreach (array_keys($sum) as $k) {
            $k = (string) $k;
            if ($n++ < $top) { ksort($agg[$k]); foreach ($agg[$k] as $y => $c) { $rows[] = ['year' => $y, 'label' => $name[$k], 'value' => $c]; } }
            else { foreach ($agg[$k] as $y => $c) { $rest[$y] = ($rest[$y] ?? 0) + $c; } if (($q['others'] ?? '1') === '0') { unset($guess[$k]); } }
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
        $seen = []; $label = []; $cand = [];
        $nm = static function (int $id) use ($all, &$label): string { // deux homonymes : l'année de naissance, sinon un numéro d'ordre, jamais le numéro de fiche
            static $by = []; if (isset($label[$id])) { return $label[$id]; }
            $p = $all[$id]; $n = trim(trim($p['first']) . ' ' . $p['last']); if ($n === '') { $n = 'Sans nom'; }
            $t = $n; if (isset($by[mb_strtolower($t)]) && $p['b']) { $t = $n . ' (' . $p['b'][0] . ')'; } $i = 2; while (isset($by[mb_strtolower($t)])) { $t = $n . ' (' . $i++ . ')'; }
            $by[mb_strtolower($t)] = true; return $label[$id] = $t; };
        foreach ($pdo->query("SELECT ew.person_id AS w, e.person_id AS p, f.partner1_id AS f1, f.partner2_id AS f2, TRIM(COALESCE(ew.note,'')) AS note, e.sort_date, e.year
            FROM event_witnesses ew JOIN events e ON e.id=ew.event_id LEFT JOIN families f ON f.id=e.family_id ORDER BY e.year, ew.id LIMIT 60000") as $r) {
            $w = (int) $r['w']; if (!isset($all[$w]) || isset($hidden[(int) $r['p']]) || isset($hidden[(int) $r['f1']]) || isset($hidden[(int) $r['f2']])) { continue; }
            $d = dchf_date($r['sort_date'], $r['year']); if (!dgo_year_ok($d[0] ?? null)) { continue; }
            $role = dgn_witness_role((string) $r['note']);
            foreach (array_unique([(int) $r['p'], (int) $r['f1'], (int) $r['f2']]) as $o) {
                if (!$o || $o === $w || !isset($all[$o]) || (!$in($w) && !$in($o))) { continue; }
                $k = $w . '|' . $o . '|' . $role; if (isset($seen[$k])) { continue; } $seen[$k] = true; // le premier acte qui les relie
                $cand[] = [$w, $o, $role, $d ? $d[0] : null];
            }
        }
        $kept = dat_links_pick($cand); if (count($kept) < count($cand)) { $limited = count($kept); $of = count($cand); }
        foreach ($kept as [$w, $o, $role, $y]) {
            if ($y === null) { $undated++; }
            $rows[] = ['a' => $nm($w), 'b' => $nm($o), 'kind' => $role, 'year' => $y ?? '', 'pa' => $w, 'pb' => $o]; $total++;
        }
    }
    if (count($rows) > DAT_MAX) { $limited = DAT_MAX; if (in_array($what, ['ages_death', 'ages_marriage', 'lives'], true)) { $total = DAT_MAX; } }
    return ['what' => $what, 'rows' => array_slice($rows, 0, DAT_MAX), 'total' => $total, 'undated' => $undated] + ($capped !== null ? ['capped' => $capped] : []) + ($guess ? ['estimated' => array_sum($guess)] : []) + ($limited !== null ? ['limited' => $limited] : []) + ($of !== null ? ['of' => $of] : []);
}

function dat_int(array $q, string $k, int $def, int $min, int $max): int
{
    $v = $q[$k] ?? ''; if (!is_scalar($v) || !preg_match('/^\d{1,6}$/', (string) $v)) { return $def; }
    return max($min, min($max, (int) $v));
}

/**
 * Trop de liens pour un dessin lisible : la même part à chaque époque (tranches de 25 ans), donc le même rythme que la base, et dans chacune
 * ceux des personnes les plus reliées. $cand : [témoin, l'autre, rôle, année ou null] dans l'ordre du temps ; le résultat garde cet ordre.
 */
function dat_links_pick(array $cand, int $max = DAT_LINKS, int $people = DAT_LINK_PEOPLE): array
{
    $deg = []; $slices = []; $rank = [];
    foreach ($cand as $i => [$a, $b, , $y]) { $deg[$a] = ($deg[$a] ?? 0) + 1; $deg[$b] = ($deg[$b] ?? 0) + 1; $slices[$y === null ? '' : (int) floor($y / 25)][] = $i; }
    if (count($cand) <= $max && count($deg) <= $people) { return $cand; }
    foreach ($slices as $l) {
        usort($l, static fn(int $i, int $j): int => [$deg[$cand[$j][0]] + $deg[$cand[$j][1]], $i] <=> [$deg[$cand[$i][0]] + $deg[$cand[$i][1]], $j]);
        foreach ($l as $n => $i) { $rank[$i] = ($n + .5) / count($l); }
    }
    asort($rank); $keep = []; $in = [];
    foreach ($rank as $i => $_) {
        [$a, $b] = $cand[$i]; if (count($in) + (isset($in[$a]) ? 0 : 1) + (isset($in[$b]) ? 0 : 1) > $people) { continue; }
        $in[$a] = $in[$b] = 1; $keep[$i] = 1; if (count($keep) >= $max) { break; }
    }
    ksort($keep); return array_values(array_intersect_key($cand, $keep));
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
