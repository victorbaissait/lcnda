<?php
declare(strict_types=1);

/**
 * 📚 Livres et impressions : ce qui manquait par rapport aux autres logiciels (docs/design/ce-qui-manque.html).
 *
 *  🔢 Autres numérotations des descendants, calculées à partir des numéros d'Aboville (daboville_positions, api.php) :
 *     - Henry (1935) : un chiffre par génération, sans point (1 → 11, 12… → 121) ; 10e enfant X, 11e A, 12e B…
 *     - Henry modernisée : pareil, mais un rang de 10 ou plus entre parenthèses : 1(10), 1(11)…
 *     - Meurgey de Tupigny (1953) : la génération en chiffres romains, puis un numéro d'ordre dans la génération (III-4).
 *     - Pélissier : comme d'Aboville, avec des lettres ; majuscule pour un garçon, minuscule pour une fille (1Ab).
 *     - Register / NGSQ : chaque descendant reçoit un numéro qui se suit, génération après génération ; son rang dans
 *       la fratrie en chiffres romains minuscules (i, ii…) ; « + » : il a lui-même une descendance dans la liste.
 *     Sources : Wikipédia (Genealogical numbering systems), Geneawiki (Numérotation), aide de Heredis.
 *     Utilisé par la liste d'Aboville (paramètre numbering) et par le livre de famille (option numbering).
 *
 *  📑 Tableaux d'ascendance chaînés (livre de famille, partie « tables ») : toute l'ascendance découpée en tableaux de
 *     4 ou 5 générations, numérotés ; chaque ancêtre de la dernière colonne qui a des parents connus renvoie
 *     « suite au tableau n » ; chaque tableau dit d'où il vient. Le même calcul existe dans le navigateur
 *     (assets/js/heritage-manques-livres.js) pour l'aperçu, l'impression et l'atelier de mise en page.
 *
 * Lecture seule : rien n'est écrit dans la base.
 */

const NUMEROTATION_SYSTEMS = ['daboville', 'henry', 'henry_mod', 'meurgey', 'pelissier', 'register'];
const NUMEROTATION_NAMES = ['daboville' => 'd’Aboville', 'henry' => 'Henry', 'henry_mod' => 'Henry modernisée', 'meurgey' => 'Meurgey de Tupigny', 'pelissier' => 'Pélissier', 'register' => 'Register (NGSQ)'];

function numerotation_system(string $s): string
{
    return in_array($s, NUMEROTATION_SYSTEMS, true) ? $s : 'daboville';
}

function numerotation_roman(int $n, bool $lower = false): string
{
    if ($n < 1 || $n > 3999) return (string) $n;
    $out = '';
    foreach ([1000 => 'M', 900 => 'CM', 500 => 'D', 400 => 'CD', 100 => 'C', 90 => 'XC', 50 => 'L', 40 => 'XL', 10 => 'X', 9 => 'IX', 5 => 'V', 4 => 'IV', 1 => 'I'] as $v => $r) {
        while ($n >= $v) { $out .= $r; $n -= $v; }
    }
    return $lower ? strtolower($out) : $out;
}

/** l'ordre d'Aboville : génération d'abord, puis le numéro (1.1 < 1.2 < 1.10 < 1.1.1) */
function numerotation_order(array $numbers): array
{
    $numbers = array_map('strval', $numbers);
    usort($numbers, static function (string $a, string $b): int {
        $ga = substr_count($a, '.'); $gb = substr_count($b, '.');
        if ($ga !== $gb) return $ga <=> $gb;
        $ka = array_map('intval', explode('.', $a)); $kb = array_map('intval', explode('.', $b));
        return $ka <=> $kb;
    });
    return $numbers;
}

/**
 * Les numéros d'un système, à partir des numéros d'Aboville.
 * @param array $positions  [numéro d'Aboville => id de personne]
 * @param array $genders    [id => 'male'|'female'|…] (pour Pélissier)
 * @return array [numéro d'Aboville => numéro dans le système]
 */
function numerotation_labels(array $positions, string $system, array $genders = []): array
{
    $system = numerotation_system($system);
    $out = [];
    $order = numerotation_order(array_keys($positions));
    if ($system === 'daboville') { foreach ($order as $n) { $out[$n] = $n; } return $out; }
    if ($system === 'henry' || $system === 'henry_mod' || $system === 'pelissier') {
        foreach ($order as $n) {
            $parts = array_map('intval', explode('.', $n));
            $s = (string) array_shift($parts);
            foreach ($parts as $i => $k) {
                if ($system === 'pelissier') {
                    $path = implode('.', array_slice(explode('.', $n), 0, $i + 2));
                    $female = (($genders[(int) ($positions[$path] ?? 0)] ?? '') === 'female');
                    $s .= $k >= 1 && $k <= 26 ? ($female ? chr(96 + $k) : chr(64 + $k)) : '(' . $k . ')';
                } elseif ($k <= 9) {
                    $s .= (string) $k;
                } elseif ($system === 'henry_mod') {
                    $s .= '(' . $k . ')';
                } else { // Henry d'origine : 10 → X, 11 → A, 12 → B… ; au-delà de Z, entre parenthèses
                    $s .= $k === 10 ? 'X' : ($k - 11 < 26 ? chr(65 + $k - 11) : '(' . $k . ')');
                }
            }
            $out[$n] = $s;
        }
        return $out;
    }
    if ($system === 'meurgey') {
        $seq = [];
        foreach ($order as $n) {
            $g = substr_count($n, '.') + 1;
            $seq[$g] = ($seq[$g] ?? 0) + 1;
            $out[$n] = $g === 1 ? 'I' : numerotation_roman($g) . '-' . $seq[$g];
        }
        return $out;
    }
    // Register / NGSQ : un numéro qui se suit ; le rang dans la fratrie en romain ; « + » s'il a des descendants listés
    $hasKids = [];
    foreach ($order as $n) { $p = strrpos($n, '.'); if ($p !== false) { $hasKids[substr($n, 0, $p)] = true; } }
    $i = 0;
    foreach ($order as $n) {
        $i++;
        $p = strrpos($n, '.');
        $rank = $p === false ? '' : ' · ' . numerotation_roman((int) substr($n, $p + 1), true);
        $out[$n] = (isset($hasKids[$n]) && $p !== false ? '+' : '') . $i . $rank;
    }
    return $out;
}

/** les sexes des personnes d'une numérotation (pour Pélissier) */
function numerotation_genders(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_map('intval', $ids)));
    $out = [];
    foreach (array_chunk($ids, 800) as $chunk) {
        if (!$chunk) continue;
        $st = $pdo->prepare('SELECT id, gender FROM persons WHERE id IN (' . implode(',', array_fill(0, count($chunk), '?')) . ')');
        $st->execute($chunk);
        foreach ($st->fetchAll(PDO::FETCH_NUM) as [$id, $g]) { $out[(int) $id] = (string) $g; }
        $st->closeCursor();
    }
    return $out;
}

/**
 * 📑 Les tableaux chaînés.
 * @param array $sosa  [numéro Sosa => id de personne] (une personne peut avoir plusieurs numéros : implexe)
 * @param int   $per   générations par tableau (4 ou 5)
 * @return array {tables: [{n, root (Sosa), from: {table, sosa}|null, cells: [sosa => id], next: [sosa => n], seen: [sosa => sosa déjà vu]}], index: [id => [[table, sosa]…]]}
 */
function tableaux_chaines_model(array $sosa, int $per = 4, int $maxTables = 400): array
{
    $per = $per === 5 ? 5 : 4;
    $tables = []; $firstSosa = []; $index = [];
    ksort($sosa, SORT_NUMERIC);
    foreach ($sosa as $s => $pid) { $firstSosa[(int) $pid] ??= (int) $s; }
    $queue = [[1, null]];
    while ($queue && count($tables) < $maxTables) {
        [$root, $from] = array_shift($queue);
        if (!isset($sosa[$root])) continue;
        $n = count($tables) + 1;
        $t = ['n' => $n, 'root' => $root, 'from' => $from, 'cells' => [], 'next' => [], 'seen' => []];
        for ($g = 0; $g < $per; $g++) {
            for ($j = 0; $j < (1 << $g); $j++) {
                $s = $root * (1 << $g) + $j;
                if (!isset($sosa[$s])) continue;
                $pid = (int) $sosa[$s];
                $t['cells'][$s] = $pid;
                $index[$pid][] = [$n, $s];
                if ($firstSosa[$pid] !== $s && $g > 0) { $t['seen'][$s] = $firstSosa[$pid]; } // implexe : déjà ailleurs
                if ($g === $per - 1 && (isset($sosa[2 * $s]) || isset($sosa[2 * $s + 1]))) {
                    if (isset($t['seen'][$s])) continue; // implexe : sa branche est déjà au Sosa noté
                    $queue[]= [$s, ['table' => $n, 'sosa' => $s]];
                    $t['next'][$s] = 0; // numéro fixé plus bas
                }
            }
        }
        $tables[] = $t;
    }
    // les renvois « suite au tableau n » : le tableau dont la racine est ce Sosa
    $byRoot = [];
    foreach ($tables as $t) { $byRoot[$t['root']] = $t['n']; }
    foreach ($tables as &$t) { foreach ($t['next'] as $s => $k) { if (!$k) { if (isset($byRoot[$s])) $t['next'][$s] = $byRoot[$s]; else unset($t['next'][$s]); } } }
    unset($t);
    return ['tables' => $tables, 'index' => $index, 'per' => $per, 'truncated' => (bool) $queue];
}

/** le livre de famille : les tableaux en HTML (une table par tableau, colonnes = générations, cases fusionnées) */
function tableaux_chaines_html(array $model, array $info, callable $e): string
{
    if (!$model['tables']) return '';
    $per = (int) $model['per'];
    $out = '<section class="sheet asc-tables"><span class="eyebrow">Tableaux d’ascendance</span><h2>Tableaux d’ascendance chaînés</h2><p>'
        . $e(i18n_fr_s(count($model['tables']) . ' tableau(x)') . ' de ' . $per . ' générations. « → tableau n » : la suite de cette branche ; chaque tableau dit d’où il vient.') . '</p>';
    $out .= '<style>.asc-t{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9.5pt;margin:6px 0 14px}.asc-t td{border:1px solid #444;padding:3px 5px;vertical-align:middle}.asc-t b{display:block}.asc-t small{display:block;color:#444}.asc-t .asc-go{font-weight:700}.asc-tab{break-inside:avoid;page-break-inside:avoid}</style>';
    foreach ($model['tables'] as $t) {
        $out .= '<div class="asc-tab"><h3>Tableau ' . (int) $t['n'] . '</h3>';
        if ($t['from']) $out .= '<p><small>' . $e('Vient du tableau ' . $t['from']['table'] . ' (Sosa ' . $t['from']['sosa'] . ').') . '</small></p>';
        $out .= '<table class="asc-t">';
        $rows = 1 << ($per - 1);
        for ($r = 0; $r < $rows; $r++) {
            $out .= '<tr>';
            for ($g = 0; $g < $per; $g++) {
                $span = 1 << ($per - 1 - $g);
                if ($r % $span !== 0) continue;
                $s = $t['root'] * (1 << $g) + intdiv($r, $span);
                $pid = $t['cells'][$s] ?? null;
                $cell = '<small>' . $s . '</small>';
                if ($pid !== null) {
                    $p = $info[$pid] ?? null;
                    $cell .= $p ? '<b>' . $e($p['name']) . '</b>' . ($p['birth'] !== '' ? '<small>° ' . $e($p['birth']) . '</small>' : '') . ($p['death'] !== '' ? '<small>† ' . $e($p['death']) . '</small>' : '') : '<b>' . $e('Personne non publiée') . '</b>';
                    if (isset($t['seen'][$s])) $cell .= '<small>' . $e('déjà en Sosa ' . $t['seen'][$s]) . '</small>';
                    if (isset($t['next'][$s])) $cell .= '<small class="asc-go">' . $e('→ suite au tableau ' . $t['next'][$s]) . '</small>';
                }
                $out .= '<td rowspan="' . $span . '">' . $cell . '</td>';
            }
            $out .= '</tr>';
        }
        $out .= '</table></div>';
    }
    // l'index des noms : où trouver chacun
    $rows = [];
    foreach ($model['index'] as $pid => $where) {
        $p = $info[$pid] ?? null; if (!$p) continue;
        $rows[] = [$p['sort'], $p['name'], implode(', ', array_map(static fn($w) => 'T' . $w[0] . ' (' . $w[1] . ')', $where))];
    }
    usort($rows, static fn($a, $b) => strcmp($a[0], $b[0]));
    if ($rows) {
        $out .= '<h3>Index des noms des tableaux</h3><div class="index">';
        foreach ($rows as [, $name, $where]) { $out .= '<div>' . $e($name) . ' <small>' . $e($where) . '</small></div>'; }
        $out .= '</div>';
    }
    if (!empty($model['truncated'])) $out .= '<p><small>' . $e('Les tableaux s’arrêtent à 400 : la suite n’est pas imprimée.') . '</small></p>';
    return $out . '</section>';
}

/** le livre en texte (Markdown, texte brut) : une liste par tableau */
function tableaux_chaines_markdown(array $model, array $info): array
{
    $L = [];
    foreach ($model['tables'] as $t) {
        $L[] = '### Tableau ' . $t['n'] . ($t['from'] ? ' (vient du tableau ' . $t['from']['table'] . ', Sosa ' . $t['from']['sosa'] . ')' : '');
        foreach ($t['cells'] as $s => $pid) {
            $p = $info[$pid] ?? null;
            $L[] = '- ' . $s . '. ' . ($p ? $p['name'] . ($p['birth'] !== '' ? ' ° ' . $p['birth'] : '') . ($p['death'] !== '' ? ' † ' . $p['death'] : '') : 'Personne non publiée') . (isset($t['next'][$s]) ? ' → suite au tableau ' . $t['next'][$s] : '');
        }
    }
    return $L;
}
