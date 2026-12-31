<?php
/**
 * Lit tout le code PHP de l'app et rend (JSON) ce qui ferait répondre « La base est occupée » tout de suite, au lieu d'attendre son tour :
 * une lecture (fetch, fetchColumn) dont la requête reste ouverte quand une écriture groupée commence, dans la même fonction ou dans une
 * fonction qu'elle appelle. SQLite n'attend (busy_timeout) que si rien n'est en cours de lecture.
 *      php tests/lib/lectures-ouvertes.php <dossier de l'app>
 */
chdir($argv[1] ?? dirname(__DIR__, 2));
const DEBUT = ['begin_write_transaction' => 1, 'begin_fc_tx' => 1];

/* 1. le code, fonction par fonction : [fichier, jetons [texte, ligne, sorte]] */
$fonctions = [];
foreach (array_merge(glob('lib/*.php'), glob('*.php')) as $fichier) {
    $jetons = array_values(array_filter(token_get_all((string) file_get_contents($fichier)), static fn($t) => !is_array($t) || !in_array($t[0], [T_WHITESPACE, T_COMMENT, T_DOC_COMMENT], true)));
    $ici = "($fichier)"; $fonctions[$ici] = [$fichier, []]; $dehors = []; $niveau = 0; $ligne = 1;
    foreach ($jetons as $i => $t) {
        [$sorte, $texte] = is_array($t) ? $t : [null, $t]; if (is_array($t)) { $ligne = $t[2]; }
        if ($sorte === T_FUNCTION) {
            $j = $i + 1; if ((is_array($jetons[$j]) ? $jetons[$j][1] : $jetons[$j]) === '&') { $j++; }
            if (is_array($jetons[$j]) && $jetons[$j][0] === T_STRING) { $dehors[] = [$ici, $niveau]; $ici = $jetons[$j][1]; $fonctions[$ici] = [$fichier, []]; }
        }
        if ($texte === '{' || $sorte === T_CURLY_OPEN || $sorte === T_DOLLAR_OPEN_CURLY_BRACES) { $niveau++; }
        if ($texte === '}') { $niveau--; if ($dehors && $niveau === end($dehors)[1]) { [$ici] = array_pop($dehors); continue; } }
        $fonctions[$ici][1][] = [$texte, $ligne, $sorte];
    }
}

/* 2. les fonctions qui commencent une écriture groupée */
$ecrivent = [];
foreach ($fonctions as $nom => [$fichier, $J]) {
    foreach ($J as $i => [$texte]) {
        if ($texte === 'beginTransaction' || (isset(DEBUT[$texte]) && $nom !== $texte && ($J[$i + 1][0] ?? '') === '(') || preg_match('/^[\'"]BEGIN IMMEDIATE/', $texte)) { $ecrivent[$nom] = 1; }
    }
}

/* 3. les lectures encore ouvertes au moment d'écrire */
$ouvertes = [];
foreach ($fonctions as $nom => [$fichier, $J]) {
    $requete = []; $ouverte = []; $n = count($J); $finWhile = -1; // une boucle « while ($r = $s->fetch()) » lit jusqu'au bout : la requête se ferme seule
    for ($i = 0; $i < $n; $i++) {
        [$texte, $ligne, $sorte] = $J[$i];
        if ($sorte === T_WHILE) { for ($p = 0, $finWhile = $i + 1; $finWhile < $n; $finWhile++) { if ($J[$finWhile][0] === '(') { $p++; } if ($J[$finWhile][0] === ')' && --$p === 0) { break; } } }
        if ($sorte === T_VARIABLE) {
            $op = $J[$i + 1][0] ?? ''; $quoi = $J[$i + 2][0] ?? '';
            if ($op === '=') {
                unset($ouverte[$texte]); for ($e = '', $j = $i + 2; $j < min($n, $i + 60) && $J[$j][0] !== ';'; $j++) { $e .= $J[$j][0]; }
                $requete[$texte] = preg_match('/->(?:prepare|query)\(/', $e) && !preg_match('/->(?:fetch|fetchColumn|fetchAll|execute)\([^;]*$/', $e);
            } elseif ($op === '->' && !empty($requete[$texte])) {
                if (in_array($quoi, ['closeCursor', 'fetchAll', 'execute'], true)) { unset($ouverte[$texte]); }
                if (in_array($quoi, ['fetch', 'fetchColumn', 'fetchObject'], true) && $i > $finWhile) { $ouverte[$texte] = $ligne; }
            }
        }
        if ($texte === 'unset') { for ($j = $i; $j < $n && $J[$j][0] !== ')'; $j++) { unset($ouverte[$J[$j][0]]); } }
        $commence = isset(DEBUT[$texte]) || $texte === 'beginTransaction' || preg_match('/^[\'"]BEGIN IMMEDIATE/', $texte);
        $appelle = $sorte === T_STRING && isset($ecrivent[$texte]) && $texte !== $nom && ($J[$i + 1][0] ?? '') === '(' && ($J[$i - 1][0] ?? '') !== '->';
        if ($commence || $appelle) { foreach ($ouverte as $v => $q) { $ouvertes["$fichier:$q $nom() $v, encore ouverte à la ligne $ligne ($texte)"] = 1; } }
    }
}
echo json_encode(['fonctions' => count($fonctions), 'ecrivent' => count($ecrivent), 'ouvertes' => array_keys($ouvertes)], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
