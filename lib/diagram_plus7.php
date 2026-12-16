<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Les 7 diagrammes manquants (assets/js/heritage-diagram-plus7.js, maquette docs/design/diagrammes-manquants.html) :
 * les chiffres que la base envoyée au navigateur (anim_people, années seules) ne donne pas.
 * GET api.php?action=diagram_lot17&what=p7funnel&rate=infant|child5|outside  (lecture seule, tout est borné)
 *  - infant  : par commune de naissance, les naissances suivies (décès connu, ou personne vivante) et les décès avant 1 an ;
 *  - child5  : la même chose avant 5 ans ;
 *  - outside : par commune du mariage, les mariages dont on connaît les communes de naissance des deux époux, et ceux où
 *              au moins un des deux est né ailleurs.
 * Seulement des comptes par commune : aucun nom de personne ne part. Une fiche confidentielle n'est jamais comptée.
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people
require_once __DIR__ . '/diagram_vie.php';  // dmo_lives, dvi_years, dgo_*

const DP7_MAX_ROWS = 400;

/** le nom d'un lieu (et sa clé de comparaison) */
function dp7_places(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query('SELECT id, name FROM places') as $r) {
        $n = trim((string) $r['name']); if ($n === '') { continue; }
        $out[(int) $r['id']] = [mb_substr($n, 0, 120), mb_strtolower($n)];
    }
    return $out;
}

/** 🔻 entonnoir : [{name, n, k}] par commune */
function dp7_funnel(PDO $pdo, string $rate): array
{
    $hid = df_hidden_people($pdo);
    $private = static fn(int $id) => ($hid[$id] ?? '') === 'private';
    $places = dp7_places($pdo);
    $b = [];
    $add = static function (int $pl, bool $hit) use (&$b, $places) {
        if (!isset($places[$pl])) { return; }
        [$name, $key] = $places[$pl];
        $b[$key] ??= ['name' => $name, 'n' => 0, 'k' => 0];
        $b[$key]['n']++; if ($hit) { $b[$key]['k']++; }
    };
    $lives = dmo_lives($pdo);
    if ($rate === 'outside') {
        $q = $pdo->query("SELECT f.partner1_id AS a, f.partner2_id AS b, e.place_id FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id
            WHERE t.gedcom_tag='MARR' AND e.place_id IS NOT NULL GROUP BY f.id");
        foreach ($q as $m) {
            $a = (int) $m['a']; $c = (int) $m['b']; $pl = (int) $m['place_id'];
            if (!$a || !$c || $private($a) || $private($c) || !isset($places[$pl])) { continue; }
            $pa = (int) ($lives[$a]['bp'] ?? 0); $pc = (int) ($lives[$c]['bp'] ?? 0);
            if (!isset($places[$pa], $places[$pc])) { continue; }
            $here = $places[$pl][1];
            $add($pl, $places[$pa][1] !== $here || $places[$pc][1] !== $here);
        }
    } else {
        $limit = $rate === 'child5' ? 5.0 : 1.0;
        foreach ($lives as $id => $p) {
            if ($private((int) $id) || !$p['b'] || !$p['bp'] || !dgo_year_ok($p['b'][0])) { continue; }
            if (!$p['d'] && !$p['living']) { continue; } // décès inconnu : on ne sait pas s'il est mort enfant
            $age = $p['d'] ? dvi_years($p['b'], $p['d']) : 99.0;
            $add((int) $p['bp'], $age < $limit);
        }
    }
    $rows = array_values($b);
    usort($rows, static fn($x, $y) => $y['n'] <=> $x['n'] ?: strcmp($x['name'], $y['name']));
    $rows = array_slice($rows, 0, DP7_MAX_ROWS);
    return ['rows' => $rows, 'rate' => $rate, 'n' => array_sum(array_column($rows, 'n')), 'k' => array_sum(array_column($rows, 'k'))];
}

function diagram_plus7_data(PDO $pdo, string $what, array $q): array
{
    if ($what !== 'p7funnel') { throw new LcndaBadInput('Donnée inconnue.'); }
    $rate = (string) ($q['rate'] ?? 'infant');
    if (!in_array($rate, ['infant', 'child5', 'outside'], true)) { throw new LcndaBadInput('Valeur incorrecte : rate.'); }
    dgo_request($q);
    return dp7_funnel($pdo, $rate);
}
