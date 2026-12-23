<?php
declare(strict_types=1);

/**
 * 👪 Le père et la mère de chacun : UNE seule règle pour tous les numéros Sosa (listes, pastilles, diagrammes, animations,
 * Trésors, site, « Que manque-t-il ? »…). Un enfant peut avoir plusieurs familles (naissance et adoption, remariage d'un
 * parent…) :
 *  - le parent biologique d'abord, le parent adoptif ensuite (seulement pour une place restée vide) ;
 *  - jamais un beau-parent (« step ») ni une famille d'accueil (« foster ») : ce ne sont pas des ancêtres (comme h_not_blood) ;
 *  - le père est le premier homme, la mère la première femme ; un parent de sexe inconnu prend la place libre ;
 *  - la même personne n'est jamais comptée deux fois (père dans deux familles).
 */

/** [enfant => [père, mère]] (0 : inconnu), pour toute la base ou pour les enfants demandés ($ids) ; $blood : sans les parents adoptifs (implexe) */
function filiation_parents(PDO $pdo, ?array $ids = null, bool $blood = false): array
{
    if ($ids === []) { return []; }
    $sql = "SELECT fc.child_id, f.partner1_id, f.partner2_id, COALESCE(fc.relation_to_partner1,''), COALESCE(fc.relation_to_partner2,''), pa.gender, pb.gender
        FROM family_children fc JOIN families f ON f.id=fc.family_id LEFT JOIN persons pa ON pa.id=f.partner1_id LEFT JOIN persons pb ON pb.id=f.partner2_id"
        . ($ids !== null ? ' WHERE fc.child_id IN (' . implode(',', array_map('intval', $ids)) . ')' : '') . ' ORDER BY fc.id';
    $all = []; $sex = ['male' => 2, 'female' => 4]; // chaque parent possible tient dans un nombre (id × 8 + sexe + 1 s'il n'est pas biologique) : 200 000 fiches en peu de mémoire
    $rows = $pdo->query($sql, PDO::FETCH_NUM);
    foreach ($rows as [$c, $a, $b, $ra, $rb, $ga, $gb]) {
        foreach ([[(int) $a, $ra, $ga], [(int) $b, $rb, $gb]] as [$p, $rel, $g]) {
            $adopted = $rel === '' || $rel === 'biological' ? 0 : 1;
            if (!$p || $p === (int) $c || $rel === 'step' || $rel === 'foster' || ($blood && $adopted)) { continue; }
            $all[(int) $c][] = $p * 8 + ($sex[$g] ?? 0) + $adopted;
        }
    }
    $rows->closeCursor();
    foreach ($all as $c => $list) { $all[$c] = filiation_pick($list); }
    return $all;
}

/** [père, mère] parmi les parents possibles (nombres de filiation_parents) */
function filiation_pick(array $list): array
{
    $fa = 0; $mo = 0;
    foreach ([0, 1] as $adopted) {
        $had = $fa || $mo; $rest = [];
        foreach ($list as $v) {
            if (($v & 1) !== $adopted) { continue; }
            $id = $v >> 3; $g = $v & 6;
            if ($id === $fa || $id === $mo) { continue; }
            if ($g === 2 && !$fa) { $fa = $id; } elseif ($g === 4 && !$mo) { $mo = $id; } elseif (!($adopted && $had && $g)) { $rest[] = $id; }
        }
        foreach ($rest as $id) { if ($id === $fa || $id === $mo) { continue; } if (!$fa) { $fa = $id; } elseif (!$mo) { $mo = $id; } }
    }
    return [$fa, $mo];
}

/**
 * Coefficient de parenté de deux personnes (Wright) = la consanguinité F de leurs enfants : tous les chemins par le sang,
 * implexe compris. Le même nombre que 🔁 Les boucles d'implexe et 💞 Consanguinité couple par couple (app-diagram-plus-core.js).
 */
function filiation_kinship(PDO $pdo, int $a, int $b, int $max = 16): float
{
    $par = []; $anc = [];
    foreach ([$a, $b] as $s => $start) {
        $seen = [$start => true]; $level = [$start];
        for ($g = 0; $g < $max && $level; $g++) {
            $new = array_values(array_filter($level, static fn($x) => !isset($par[$x])));
            foreach (array_chunk($new, 800) as $chunk) { $par += filiation_parents($pdo, $chunk, true) + array_fill_keys($chunk, [0, 0]); }
            $next = [];
            foreach ($level as $x) { foreach ($par[$x] as $p) { if ($p && !isset($seen[$p])) { $seen[$p] = true; $next[] = $p; } } }
            $level = $next;
        }
        $anc[$s] = $seen;
    }
    $todo = array_keys(array_intersect_key($anc[0], $anc[1]));
    if (!$todo) { return 0.0; }
    // seulement les branches qui mènent à un ancêtre commun
    $kids = []; foreach ($par as $x => $pp) { foreach ($pp as $p) { if ($p) { $kids[$p][] = $x; } } }
    $ok = []; while ($todo) { $x = array_pop($todo); if (!isset($ok[$x])) { $ok[$x] = true; foreach ($kids[$x] ?? [] as $k) { $todo[] = $k; } } }
    $up = static fn(int $x): array => array_values(array_filter($par[$x] ?? [], static fn($p) => $p && isset($ok[$p])));
    $depth = []; $deep = static function (int $x) use (&$deep, &$depth, $up): int {
        if (isset($depth[$x])) { return $depth[$x]; }
        $depth[$x] = 0; $d = 0; foreach ($up($x) as $p) { $d = max($d, $deep($p) + 1); }
        return $depth[$x] = $d;
    };
    // φ(i, j) : on remonte toujours par la personne la plus récente (elle n'est pas l'ancêtre de l'autre)
    $memo = []; $phi = static function (int $i, int $j) use (&$phi, &$memo, $deep, $up): float {
        if ($i !== $j && $deep($i) < $deep($j)) { [$i, $j] = [$j, $i]; }
        if (isset($memo[$i][$j])) { return $memo[$i][$j]; }
        $memo[$i][$j] = 0.0; $pp = $up($i); // 0 le temps du calcul : une boucle dans l'arbre ne tourne pas sans fin
        if ($i === $j) { return $memo[$i][$j] = .5 * (1 + (count($pp) === 2 ? $phi($pp[0], $pp[1]) : 0)); }
        $f = 0.0; foreach ($pp as $p) { $f += .5 * $phi($p, $j); }
        return $memo[$i][$j] = $f;
    };
    return $phi($a, $b);
}
