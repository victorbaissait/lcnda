<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 📅 Diagrammes animés 1 à 10 : la base, année par année (assets/js/heritage-diagram-anime-temps.js).
 * GET api.php?action=diagram_epoques&what=… (+ le groupe et la période communs : dg_*, lib/diagram_options.php ; gender=male|female)
 *  - ages_death, ages_marriage : une ligne par personne {year (naissance ; mariage), value, group (sexe), pid, pa (l'autre époux)} ;
 *  - lives       : {year (naissance), age, group (sexe), pid}, pour la courbe de survie ;
 *  - firstnames, surnames, birthplaces (année de naissance), occupations (naissance + 30, ou la date du métier), causes (décès) : {year, label, value} ;
 *  - months      : naissances, mariages, décès, une ligne par année et par mois {year, month, value, serie} ;
 *  - villages    : les mariages entre les lieux de naissance des époux {year, from, to, value} ;
 *  - links       : qui est relié à qui {year ('' : sans date), a, b, kind, pa, pb} : links_acts, les témoins et parrains des actes ; links_net, les voisins,
 *    amis, associés… de « 🤝 Son réseau » (sauf les liens affectifs : conflit, rupture…) ; links, les deux.
 *  pid, pa, pb : les fiches, jamais écrites ; une fiche devenue confidentielle depuis sort de la vidéo (hide, heritage-diagram-anime-construit.js).
 * → {rows, total, undated, capped?, estimated? : métiers sans date, placés 30 ans après la naissance (écrit en bas du dessin) ;
 *   limited? : la liste s'arrête là ; of? : sur combien de liens (écrit aussi) ; free? : relations vers un nom sans fiche, laissées de côté (dit à l'écran)}. Tout part dans des images, des vidéos ou un site : JAMAIS un vivant, une fiche, un acte ni un lieu confidentiels, même pour
 *   compter (df_hidden_people, les règles de l'export à partager), et sans moyen de le demander autrement. Lecture seule, requêtes bornées.
 */

require_once __DIR__ . '/diagram_appcount.php'; // dac_people, dac_marriages, dac_occupations ; dchf_*, dgo_*
require_once __DIR__ . '/dates_feter.php';      // df_hidden_people
if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
if (!function_exists('private_events_shadow')) { require_once __DIR__ . '/heritage_tools.php'; }
require_once __DIR__ . '/visibilite.php';

const DAT_WHAT = ['ages_death', 'ages_marriage', 'lives', 'firstnames', 'surnames', 'birthplaces', 'occupations', 'causes', 'months', 'villages', 'links', 'links_acts', 'links_net'];
const DAT_MAX = 20000;
const DAT_LINKS = 1200;      // un réseau plus chargé ne se lit plus : dat_links_pick() choisit, et c'est dit en bas du dessin
const DAT_LINK_PEOPLE = 120; // au-delà d'une centaine de points, on ne lit plus les noms ; &top=… : de 10 à 400

/** les relations de « Son réseau » (rs_types, lib/relations_reseau.php) => [le mot écrit, vrai : c'est la personne qui a ce rôle, pas l'autre] ; sans les liens affectifs */
const DAT_RELATIONS = ['ami' => ['ami', false], 'voisin' => ['voisin', false], 'associe' => ['associé', false], 'collegue' => ['collègue', false], 'compagnon_armes' => ['compagnon d’armes', false],
    'employeur' => ['employeur', false], 'employe' => ['employeur', true], 'maitre' => ['maître et domestique', false], 'domestique' => ['maître et domestique', true],
    'maitre_apprentissage' => ['maître d’apprentissage', false], 'apprenti' => ['maître d’apprentissage', true], 'tuteur' => ['tuteur', false], 'pupille' => ['tuteur', true],
    'parrain' => ['parrain', false], 'filleul' => ['parrain', true], 'nourrice' => ['nourrice', false], 'nourrisson' => ['nourrice', true], 'autre' => ['autre relation', false]];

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
    $rows = []; $undated = 0; $total = 0; $capped = null; $guess = []; $limited = null; $of = null; $free = 0;

    if ($what === 'ages_death' || $what === 'lives') {
        $capped = (int) date_ici('Y') - 100; // les vivants ne sont pas comptés : après cette année de naissance, il ne resterait que ceux qui sont morts jeunes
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
    } else { // links : témoins, parrains… de chaque acte ; voisins, amis, associés… de « Son réseau »
        $seen = []; $label = []; $cand = [];
        $add = static function (int $a, int $b, string $role, ?int $y) use (&$cand, $all, $in): void { if ($a && $b && $a !== $b && isset($all[$a], $all[$b]) && ($in($a) || $in($b)) && dgo_year_ok($y)) { $cand[] = [$a, $b, $role, $y]; } };
        $nm = static function (int $id) use ($all, &$label): string { // deux homonymes : l'année de naissance, sinon un numéro d'ordre, jamais le numéro de fiche
            static $by = []; if (isset($label[$id])) { return $label[$id]; }
            $p = $all[$id]; $n = trim(trim($p['first']) . ' ' . $p['last']); if ($n === '') { $n = 'Personne sans nom'; }
            $t = $n; if (isset($by[mb_strtolower($t)]) && $p['b']) { $t = $n . ' (' . $p['b'][0] . ')'; } $i = 2; while (isset($by[mb_strtolower($t)])) { $t = $n . ' (' . $i++ . ')'; }
            $by[mb_strtolower($t)] = true; return $label[$id] = $t; };
        if ($what !== 'links_net') {
            foreach ($pdo->query("SELECT ew.person_id AS w, e.person_id AS p, f.partner1_id AS f1, f.partner2_id AS f2, TRIM(COALESCE(ew.note,'')) AS note, e.sort_date, e.year
                FROM event_witnesses ew JOIN events e ON e.id=ew.event_id LEFT JOIN families f ON f.id=e.family_id ORDER BY e.year, ew.id LIMIT 60000") as $r) {
                if (isset($hidden[(int) $r['p']]) || isset($hidden[(int) $r['f1']]) || isset($hidden[(int) $r['f2']])) { continue; }
                $role = dgn_witness_role((string) $r['note']); $d = dchf_date($r['sort_date'], $r['year']);
                foreach (array_unique([(int) $r['p'], (int) $r['f1'], (int) $r['f2']]) as $o) { $add((int) $r['w'], $o, $role, $d[0] ?? null); }
            }
        }
        if ($what !== 'links_acts' && db_table_exists($pdo, 'person_relations')) {
            foreach ($pdo->query('SELECT person_id, other_id, rel_type, rel_label, year_from, year_to FROM person_relations ORDER BY id LIMIT 60000') as $r) {
                [$role, $back] = DAT_RELATIONS[(string) $r['rel_type']] ?? ['', false]; if ($role === '') { continue; }
                if (!$r['other_id']) { $free += $in((int) $r['person_id']) ? 1 : 0; continue; } // un nom sans fiche : on ne sait pas si la personne vit, elle ne sort pas ; l'écran dit combien
                $p = (int) $r['person_id']; $o = (int) $r['other_id']; [$a, $b] = $back ? [$p, $o] : [$o, $p]; // $a : celui qui a ce rôle pour l'autre
                if ($role === 'parrain' && ($all[$a]['g'] ?? '') === 'female') { $role = 'marraine'; }
                if ($role === 'autre relation' && trim((string) $r['rel_label']) !== '') { $role = mb_substr(trim((string) $r['rel_label']), 0, 40); }
                $y = $r['year_from'] ?? $r['year_to']; $add($a, $b, $role, $y === null ? null : (int) $y);
            }
        }
        usort($cand, static fn(array $x, array $y): int => ($x[3] ?? 99999) <=> ($y[3] ?? 99999)); // dans l'ordre du temps ; sans date : à la fin
        $cand = array_values(array_filter($cand, static function (array $c) use (&$seen): bool { $k = min($c[0], $c[1]) . '|' . max($c[0], $c[1]) . '|' . $c[2]; if (isset($seen[$k])) { return false; } return $seen[$k] = true; })); // la première fois qu'ils sont reliés
        $kept = dat_links_pick($cand, dat_int($q, 'top', DAT_LINK_PEOPLE, 10, 400)); if (count($kept) < count($cand)) { $limited = count($kept); $of = count($cand); }
        foreach ($kept as [$w, $o, $role, $y]) {
            if ($y === null) { $undated++; }
            $rows[] = ['a' => $nm($w), 'b' => $nm($o), 'kind' => $role, 'year' => $y ?? '', 'pa' => $w, 'pb' => $o]; $total++;
        }
    }
    if (count($rows) > DAT_MAX) { $limited = DAT_MAX; if (in_array($what, ['ages_death', 'ages_marriage', 'lives'], true)) { $total = DAT_MAX; } }
    return ['what' => $what, 'rows' => array_slice($rows, 0, DAT_MAX), 'total' => $total, 'undated' => $undated] + ($capped !== null ? ['capped' => $capped] : []) + ($guess ? ['estimated' => array_sum($guess)] : []) + ($limited !== null ? ['limited' => $limited] : []) + ($of !== null ? ['of' => $of] : []) + ($free ? ['free' => $free] : []);
}

function dat_int(array $q, string $k, int $def, int $min, int $max): int
{
    $v = $q[$k] ?? ''; if (!is_scalar($v) || !preg_match('/^\d{1,6}$/', (string) $v)) { return $def; }
    return max($min, min($max, (int) $v));
}

/**
 * Trop de monde pour un dessin lisible : on retire une à une les personnes les moins reliées à celles qui restent. Il reste donc des groupes qui
 * se tiennent, pas des paires éparses. On retire la même part à chaque époque (tranches de 25 ans) : le film garde le rythme de la base.
 * $cand : [témoin, l'autre, rôle, année ou null] dans l'ordre du temps ; le résultat garde cet ordre.
 */
function dat_links_pick(array $cand, int $people, int $max = DAT_LINKS): array
{
    $adj = []; $slice = []; $links = count($cand);
    foreach ($cand as [$a, $b, , $y]) {
        $adj[$a][$b] = ($adj[$a][$b] ?? 0) + 1; $adj[$b][$a] = ($adj[$b][$a] ?? 0) + 1;
        $s = $y === null ? 'x' : (int) floor($y / 25); $slice[$a] ??= $s; $slice[$b] ??= $s;
    }
    $left = count($adj); if ($left <= $people && $links <= $max) { return $cand; }
    $size = array_count_values($slice); $stay = $size; $pile = []; $low = array_fill_keys(array_keys($size), 0);
    foreach ($adj as $p => $l) { $pile[$slice[$p]][count($l)][] = $p; }
    while ($left > 0 && ($left > $people || $links > $max)) {
        $s = null; $best = -INF; foreach ($stay as $k => $n) { if ($n > 0 && ($r = ($n - 2) / $size[$k]) > $best) { $best = $r; $s = $k; } } // la tranche qui dépasse le plus
        $p = null; while ($p === null) { // la moins reliée de cette tranche ; une ligne de pile périmée (personne retirée, ou moins reliée depuis) est sautée
            if (empty($pile[$s][$low[$s]])) { $low[$s]++; continue; }
            $x = array_pop($pile[$s][$low[$s]]); if (isset($adj[$x]) && count($adj[$x]) === $low[$s]) { $p = $x; }
        }
        foreach ($adj[$p] as $o => $n) { $links -= $n; unset($adj[$o][$p]); $d = count($adj[$o]); $t = $slice[$o]; $pile[$t][$d][] = $o; if ($d < $low[$t]) { $low[$t] = $d; } }
        unset($adj[$p]); $stay[$s]--; $left--;
    }
    return array_values(array_filter($cand, static fn(array $c): bool => isset($adj[$c[0]], $adj[$c[1]])));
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
