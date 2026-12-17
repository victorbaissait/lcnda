<?php
declare(strict_types=1);

/**
 * 🧩 Les fonds partout (assets/js/app-fond-partout.js) : un fond du catalogue commun (assets/js/app-fond.js) gardé par un autre outil
 * que les pages et les tableaux (présentation, mise en page, Mon site web…) :
 *  - « fond:<clé> » : une clé du catalogue (la même liste que les tableaux : BOARD_FOND_KINDS ; « photo » n'a pas de sens ici),
 *  - « perso:<id> » : un de « Mes fonds » ; sa tuile recopiée ({nom, svg, r}) repasse par la liste blanche de lib/fonds_perso.php.
 */
require_once __DIR__ . '/fonds_perso.php';
require_once __DIR__ . '/boards_fonds.php';

/** la valeur gardée, ou '' si elle est inconnue */
function fond_partout_value(mixed $v): string
{
    $v = is_string($v) ? $v : '';
    if (str_starts_with($v, 'fond:') && $v !== 'fond:photo' && in_array(substr($v, 5), BOARD_FOND_KINDS, true)) { return $v; }
    return preg_match('/^perso:[a-z0-9]{4,24}$/', $v) ? $v : '';
}

/** la tuile recopiée d'un de « Mes fonds » (assainie), ou null */
function fond_partout_perso(string $v, mixed $p): ?array
{
    if (!str_starts_with($v, 'perso:') || !is_array($p)) { return null; }
    $c = fonds_perso_clean_one(['id' => substr($v, 6)] + $p);
    if (!$c) { return null; }
    unset($c['id']);
    return $c;
}
