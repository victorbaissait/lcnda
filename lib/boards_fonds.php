<?php
declare(strict_types=1);

/**
 * 🧩 Le fond d'un tableau (assets/js/heritage-boards-fonds.js ; maquette docs/design/tableaux-fonds.html).
 * Un seul catalogue avec le fond des pages (assets/js/app-fond.js : KINDS) : la clé « bg » d'un tableau est
 *  - une des anciennes (dots, grid, lines, plain, paper, dark, cork, custom : dessinées comme avant),
 *  - un fond du catalogue (même nom que dans app-fond.js),
 *  - ou « perso:<id> » (un de « Mes fonds », clé genealogie-fonds-perso ; sa tuile est recopiée, assainie, dans « bgFond.perso »
 *    pour que le tableau garde son fond sur un autre ordinateur ou si le fond est supprimé).
 * « bgFond » : {ink, int, paper, size, veil, img: {media_id, fit}, perso: {nom, svg, r}} — rien d'autre n'est gardé.
 * L'image d'un fond est un média de l'app (envoyé par upload.php, rangé avec le tableau) : seul son numéro est gardé ici.
 */

const BOARD_FOND_LEGACY = ['dots', 'grid', 'lines', 'plain', 'paper', 'dark', 'cork', 'custom'];
/** la même liste que KINDS dans app-fond.js (tests/test-boards-fonds.js vérifie qu'elles restent pareilles) */
const BOARD_FOND_KINDS = ['carreaux', 'uni', 'points', 'ligne', 'milli', 'grain', 'toile', 'degrade', 'registre', 'verge', 'arbre', 'cartes', 'tomettes', 'halo', 'photo',
    'kraft', 'parchemin', 'japon', 'lin', 'marbre', 'aquarelle', 'bullet', 'musique', 'iso', 'plan', 'tennis', 'damier', 'pois', 'chevrons', 'arlequin', 'ecailles',
    'seigaiha', 'etoiles', 'jouy', 'morris', 'dentelle', 'ciment', 'parquet', 'herbier', 'boussole', 'constellation',
    'papier', 'calque', 'pastel', 'traits', 'seyes', 'croix', 'hachures', 'vichy', 'abeille', 'mosaique', 'pointcroix', 'rayfleurs',
    'liege', 'sombre', 'ardoise', 'nuit', 'bois', 'carton', 'ecorce', 'sable'];

/** la clé du fond, vérifiée ; « dots » (comme avant) si inconnue */
function board_fond_bg(mixed $bg): string
{
    $bg = is_string($bg) ? $bg : '';
    if (in_array($bg, BOARD_FOND_LEGACY, true) || in_array($bg, BOARD_FOND_KINDS, true) || preg_match('/^perso:[a-z0-9]{4,24}$/', $bg)) { return $bg; }
    return 'dots';
}

/** les réglages du fond, nettoyés ; null s'il n'y a rien à garder */
function board_fond_clean(mixed $f, string $bg = ''): ?array
{
    if (!is_array($f)) { return null; }
    $hex = static fn($v) => is_string($v) && preg_match('/^#[0-9a-f]{6}$/i', $v) ? strtolower($v) : '';
    $out = [];
    if (($v = $hex($f['ink'] ?? '')) !== '') { $out['ink'] = $v; }
    if (($v = $hex($f['paper'] ?? '')) !== '') { $out['paper'] = $v; }
    if (is_numeric($f['int'] ?? null)) { $out['int'] = max(1, min(10, (int) round((float) $f['int']))); }
    if (in_array($f['size'] ?? '', ['s', 'm', 'l'], true)) { $out['size'] = (string) $f['size']; }
    if (is_numeric($f['veil'] ?? null) && (int) round((float) $f['veil']) > 0) { $out['veil'] = min(90, (int) round((float) $f['veil'])); }
    $img = is_array($f['img'] ?? null) ? $f['img'] : null;
    if ($img && (int) ($img['media_id'] ?? 0) > 0) {
        $out['img'] = ['media_id' => (int) $img['media_id'], 'fit' => ($img['fit'] ?? '') === 'cover' ? 'cover' : 'tile'];
    }
    if (str_starts_with($bg, 'perso:') && is_array($f['perso'] ?? null) && function_exists('fonds_perso_clean_one')) {
        $p = fonds_perso_clean_one(['id' => substr($bg, 6)] + $f['perso']);
        if ($p) { unset($p['id']); $out['perso'] = $p; }
    }
    return $out ?: null;
}
