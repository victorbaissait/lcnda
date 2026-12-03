<?php
declare(strict_types=1);

/**
 * 🖌 Cadres d'un bloc, d'un widget ou d'une section (assets/js/heritage-cadres.js) : les mêmes règles que ext.cadres.clean().
 * Un style = ['bw' => 0..8, 'bc' => nom de la palette ou #rrggbb, 'br' => 0..24, 'bs' => un style de CADRE_STYLES,
 * 'shadow' => on|off, 'head' => plain|color, 'sides' => ['t'|'r'|'b'|'l' => ['w' => 0..8, 's' => style, 'c' => couleur]],
 * 'rc' => [4 coins, 0..24], 'sh' => 1 à 3 ombres ['x' => -40..40, 'y' => -40..40, 'b' => 0..60, 's' => -20..40, 'c' => couleur,
 * 'o' => 0..100, 'i' => true], 'pd' / 'mg' => 0..80 (espace dedans / autour), 'pdc' / 'mgc' => [4 côtés, 0..80]] ;
 * 'bs' peut aussi être un trait dessiné (CADRE_DRAWN : une image SVG en border-image) ; ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel).
 * Utilisé par lib/topic_sheets.php (blocs, intertitres et fiche entière), lib/family_booklets.php (parties du livret),
 * lib/art_engine.php (pages de profils et d’artiste), lib/website.php (blocs de Mon site web, publié compris) et lib/rapports_traitements.php.
 */

/** tous les styles de trait de CSS (border-style), liste fermée */
const CADRE_CSS_STYLES = ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none', 'hidden'];
/** les traits dessinés (mêmes dessins que DRAWN dans heritage-cadres.js) : nom => [période, motif de la bande du haut, coin] ; {c} = la couleur */
const CADRE_DRAWN = [
    'longdash' => [36, '<rect x="6" width="24" height="12" fill="{c}"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'dashdot' => [48, '<rect x="4" width="24" height="12" fill="{c}"/><circle cx="38" cy="6" r="5" fill="{c}"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'dashdotdot' => [60, '<rect x="4" width="24" height="12" fill="{c}"/><circle cx="38" cy="6" r="5" fill="{c}"/><circle cx="51" cy="6" r="5" fill="{c}"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'dots' => [24, '<circle cx="12" cy="6" r="6" fill="{c}"/>', '<circle cx="6" cy="6" r="6" fill="{c}"/>'],
    'stitch' => [20, '<rect x="3" y="4" width="12" height="4" rx="2" fill="{c}"/>', '<rect x="4" y="4" width="8" height="4" rx="2" fill="{c}"/><rect x="4" y="4" width="4" height="8" rx="2" fill="{c}"/>'],
    'wave' => [48, '<path d="M0 6 Q12 -1 24 6 T48 6" fill="none" stroke="{c}" stroke-width="4"/>', '<circle cx="7" cy="7" r="3" fill="{c}"/>'],
    'zigzag' => [24, '<polyline points="0,10 6,2 12,10 18,2 24,10" fill="none" stroke="{c}" stroke-width="3"/>', '<circle cx="7" cy="7" r="3" fill="{c}"/>'],
    'saw' => [24, '<path d="M0 12 L12 0 V12 L24 0 V12 Z" fill="{c}"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'crenel' => [24, '<rect width="12" height="12" fill="{c}"/><rect x="12" y="7" width="12" height="5" fill="{c}"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'double2' => [12, '<rect width="12" height="6" fill="{c}"/><rect y="9" width="12" height="2" fill="{c}"/>', '<rect width="12" height="6" fill="{c}"/><rect width="6" height="12" fill="{c}"/><rect x="9" y="9" width="3" height="2" fill="{c}"/><rect x="9" y="9" width="2" height="3" fill="{c}"/>'],
    'triple' => [12, '<rect width="12" height="3" fill="{c}"/><rect y="4.5" width="12" height="3" fill="{c}"/><rect y="9" width="12" height="3" fill="{c}"/>', '<rect width="12" height="3" fill="{c}"/><rect width="3" height="12" fill="{c}"/><rect x="4.5" y="4.5" width="7.5" height="3" fill="{c}"/><rect x="4.5" y="4.5" width="3" height="7.5" fill="{c}"/><rect x="9" y="9" width="3" height="3" fill="{c}"/>'],
    'scallop' => [24, '<path d="M0 11 A12 9 0 0 1 24 11" fill="none" stroke="{c}" stroke-width="3"/>', '<circle cx="8" cy="8" r="3.5" fill="{c}"/>'],
    'diamonds' => [16, '<polygon points="0,6 8,0 16,6 8,12" fill="{c}"/>', '<polygon points="6,0 12,6 6,12 0,6" fill="{c}"/>'],
    'hatch' => [8, '<rect width="8" height="2" fill="{c}"/><rect y="10" width="8" height="2" fill="{c}"/><path d="M0 12 L8 0" stroke="{c}" stroke-width="2"/>', '<rect width="12" height="2" fill="{c}"/><rect width="2" height="12" fill="{c}"/><rect x="10" y="10" width="2" height="2" fill="{c}"/>'],
    'rope' => [12, '<path d="M-8 12 L2 0 M-2 12 L8 0 M4 12 L14 0 M10 12 L20 0" stroke="{c}" stroke-width="3.5"/>', '<circle cx="6" cy="6" r="5" fill="{c}"/>'],
    'pearls' => [14, '<circle cx="7" cy="6" r="5" fill="{c}"/>', '<circle cx="6" cy="6" r="5.5" fill="{c}"/>'],
    'chain' => [24, '<ellipse cx="6" cy="6" rx="7" ry="4" fill="none" stroke="{c}" stroke-width="2.2"/><ellipse cx="18" cy="6" rx="7" ry="4" fill="none" stroke="{c}" stroke-width="2.2"/>', '<circle cx="6" cy="6" r="4" fill="none" stroke="{c}" stroke-width="2.2"/>'],
    'greek' => [24, '<path d="M0 11 H24 M3 11 V1 H19 V8 H9 V4 H14" fill="none" stroke="{c}" stroke-width="2"/>', '<rect x="1" y="1" width="10" height="10" fill="none" stroke="{c}" stroke-width="2"/>'],
    'corners' => [12, '<rect y="5" width="12" height="2" fill="{c}"/>', '<path d="M0 0 H12 V4 Q5 5 4 12 H0 Z" fill="{c}"/><circle cx="9" cy="9" r="2" fill="{c}"/>'],
    'photo' => [12, '<rect width="12" height="12" fill="#ffffff"/><rect y="10.5" width="12" height="1.5" fill="{c}"/>', '<rect width="12" height="12" fill="#ffffff"/><rect x="10.5" y="10.5" width="1.5" height="1.5" fill="{c}"/>'],
    'stamp' => [24, '<path d="M0 12 V4 L3 2 L6 4.5 L9 1.5 L12 3.5 L15 1 L18 4 L21 2 L24 3.5 V12 Z" fill="{c}" fill-opacity=".9"/>', '<path d="M12 12 H3 L2 4 L4.5 2.5 L3.5 0.5 L8 2 L12 1 Z" fill="{c}" fill-opacity=".9"/>'],
    'pencil' => [24, '<path d="M0 5 Q6 3.5 12 5.5 T24 5" fill="none" stroke="{c}" stroke-width="2.4" stroke-linecap="round"/><path d="M0 8 Q8 9 14 7.3 T24 7.8" fill="none" stroke="{c}" stroke-width="1.2" stroke-opacity=".6"/>', '<path d="M5.5 12 Q5 8 5.6 5.4 Q8.5 4.7 12 5" fill="none" stroke="{c}" stroke-width="2.4" stroke-linecap="round"/>'],
    // lignes, motifs et ornements ajoutés (groupes repliables du panneau : Lignes, Motifs, Ornements)
    'english' => [12, '<rect width="12" height="2" fill="{c}"/><rect y="5" width="12" height="7" fill="{c}"/>', '<rect width="12" height="2" fill="{c}"/><rect width="2" height="12" fill="{c}"/><rect x="5" y="5" width="7" height="7" fill="{c}"/>'],
    'longdashdot' => [60, '<rect x="4" y="3" width="36" height="6" fill="{c}"/><circle cx="50" cy="6" r="3.5" fill="{c}"/>', '<rect x="3" y="3" width="9" height="6" fill="{c}"/><rect x="3" y="3" width="6" height="9" fill="{c}"/>'],
    'dwave' => [24, '<path d="M0 4 Q6 0 12 4 T24 4" fill="none" stroke="{c}" stroke-width="2"/><path d="M0 9.5 Q6 5.5 12 9.5 T24 9.5" fill="none" stroke="{c}" stroke-width="2"/>', '<circle cx="7" cy="7" r="3" fill="{c}"/>'],
    'dotbar' => [24, '<rect x="3" y="1" width="3" height="10" rx="1" fill="{c}"/><circle cx="15" cy="6" r="3" fill="{c}"/>', '<rect x="3" y="3" width="7" height="7" fill="{c}"/>'],
    'chevrons' => [12, '<polyline points="3,1.5 9,6 3,10.5" fill="none" stroke="{c}" stroke-width="2.5" stroke-linejoin="round"/>', '<rect x="3" y="3" width="6" height="6" fill="{c}"/>'],
    'sqdots' => [16, '<rect x="4" y="2" width="8" height="8" fill="{c}"/>', '<rect x="2" y="2" width="8" height="8" fill="{c}"/>'],
    'cord' => [8, '<path d="M-6 9.5 L2 2.5 M-2 9.5 L6 2.5 M2 9.5 L10 2.5 M6 9.5 L14 2.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>', '<circle cx="6" cy="6" r="3.5" fill="{c}"/>'],
    'stars' => [16, '<polygon points="8,0.8 9.4,4.5 13.3,4.7 10.2,7.1 11.3,10.9 8,8.7 4.7,10.9 5.8,7.1 2.7,4.7 6.6,4.5" fill="{c}"/>', '<polygon points="6,0.8 7.4,4.5 11.3,4.7 8.2,7.1 9.3,10.9 6,8.7 2.7,10.9 3.8,7.1 0.7,4.7 4.6,4.5" fill="{c}"/>'],
    'hearts' => [16, '<path d="M8 11 C2 7.5 2 2 5.3 2 C6.8 2 7.6 3 8 4 C8.4 3 9.2 2 10.7 2 C14 2 14 7.5 8 11 Z" fill="{c}"/>', '<path d="M6 11 C0 7.5 0 2 3.3 2 C4.8 2 5.6 3 6 4 C6.4 3 7.2 2 8.7 2 C12 2 12 7.5 6 11 Z" fill="{c}"/>'],
    'flowers' => [16, '<circle cx="8" cy="3.4" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8" cy="8.6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="5.4" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="10.6" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8" cy="6" r="1.5" fill="{c}"/>', '<circle cx="6" cy="3.4" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="6" cy="8.6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="3.4" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="8.6" cy="6" r="2.4" fill="{c}" fill-opacity=".7"/><circle cx="6" cy="6" r="1.5" fill="{c}"/>'],
    'crossstitch' => [12, '<path d="M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>', '<path d="M2.5 2.5 L9.5 9.5 M9.5 2.5 L2.5 9.5" stroke="{c}" stroke-width="2" stroke-linecap="round"/>'],
    'ivy' => [24, '<path d="M0 8 Q6 4 12 8 T24 8" fill="none" stroke="{c}" stroke-width="1.4"/><path d="M5 6.5 Q2 1 7.5 0.8 Q9 4.5 5 6.5 Z" fill="{c}"/><path d="M18 9.8 Q21 5 23.5 6.5 Q22.5 10.5 18 9.8 Z" fill="{c}"/>', '<path d="M7 7 Q1 6 1.5 1.5 Q6 1 7 7 Z" fill="{c}"/><circle cx="9" cy="9" r="1.6" fill="{c}"/>'],
    'laurel' => [16, '<rect y="5.4" width="16" height="1.2" fill="{c}"/><ellipse cx="8" cy="3.4" rx="4" ry="1.7" transform="rotate(-25 8 3.4)" fill="{c}"/><ellipse cx="8" cy="8.6" rx="4" ry="1.7" transform="rotate(25 8 8.6)" fill="{c}"/>', '<circle cx="6" cy="6" r="2.6" fill="{c}"/><circle cx="9.5" cy="9.5" r="1.4" fill="{c}"/>'],
    'wheat' => [14, '<rect y="5.4" width="14" height="1.2" fill="{c}"/><ellipse cx="5" cy="3.6" rx="3.2" ry="1.5" transform="rotate(-35 5 3.6)" fill="{c}"/><ellipse cx="5" cy="8.4" rx="3.2" ry="1.5" transform="rotate(35 5 8.4)" fill="{c}"/><ellipse cx="11" cy="6" rx="3" ry="1.4" fill="{c}"/>', '<ellipse cx="6" cy="6" rx="3.5" ry="1.8" transform="rotate(45 6 6)" fill="{c}"/>'],
    'artdeco' => [24, '<rect width="24" height="1.5" fill="{c}"/><path d="M0 12 V9.5 H4 V7 H8 V4.5 H16 V7 H20 V9.5 H24 V12 Z" fill="{c}"/>', '<rect width="12" height="1.5" fill="{c}"/><rect width="1.5" height="12" fill="{c}"/><rect x="4" y="4" width="3.5" height="3.5" fill="{c}"/><rect x="9.5" y="9.5" width="2.5" height="2.5" fill="{c}"/>'],
    'baroque' => [12, '<rect y="4" width="12" height="1.6" fill="{c}"/><rect y="7.5" width="12" height="0.8" fill="{c}"/>', '<path d="M12 4.8 H9 Q4.8 4.8 4.8 9 V12" fill="none" stroke="{c}" stroke-width="1.6"/><path d="M12 7.9 H10 Q7.9 7.9 7.9 10 V12" fill="none" stroke="{c}" stroke-width="0.8"/><path d="M6.5 4.8 Q1 6 1 3 Q1 1 3 1 Q6 1 4.8 6.5" fill="none" stroke="{c}" stroke-width="1.4"/><circle cx="3" cy="3" r="1" fill="{c}"/>'],
    'guilloche' => [12, '<path d="M0 6 Q3 0.5 6 6 T12 6" fill="none" stroke="{c}" stroke-width="1.2"/><path d="M0 6 Q3 11.5 6 6 T12 6" fill="none" stroke="{c}" stroke-width="1.2"/><rect width="12" height="0.8" fill="{c}"/><rect y="11.2" width="12" height="0.8" fill="{c}"/>', '<rect width="12" height="0.8" fill="{c}"/><rect width="0.8" height="12" fill="{c}"/><circle cx="7" cy="7" r="3.2" fill="none" stroke="{c}" stroke-width="1.2"/><rect x="11.2" y="11.2" width="0.8" height="0.8" fill="{c}"/>'],
    'postage' => [8, '<path d="M0 0 H2 A2 2 0 0 0 6 0 H8 V8 H0 Z" fill="{c}"/><rect y="10" width="8" height="1" fill="{c}"/>', '<path d="M3 0 H12 V8 H8 V12 H0 V3 A3 3 0 0 0 3 0 Z" fill="{c}"/><rect x="10" y="10" width="2" height="1" fill="{c}"/><rect x="10" y="10" width="1" height="2" fill="{c}"/>'],
    'film' => [12, '<path d="M0 0 H12 V12 H0 Z M3.5 3 H8.5 V8 H3.5 Z" fill="{c}" fill-rule="evenodd"/>', '<rect width="12" height="12" fill="{c}"/>'],
    'torn' => [36, '<path d="M0 12 V6 L2 4.5 L4 6.5 L7 3.5 L9 5 L12 2.5 L14 5.5 L17 4 L19 6 L22 3 L25 5 L27 3.5 L30 6 L33 4 L36 6 V12 Z" fill="{c}" fill-opacity=".85"/><path d="M0 12 V8 L3 7.5 L6 8.5 L10 7 L14 8.5 L18 7.5 L22 8.8 L26 7.2 L30 8.5 L33 7.5 L36 8 V12 Z" fill="{c}"/>', '<path d="M12 12 H6 L6.5 9 L5 7 L7 5.5 L9 6.5 L12 5.5 Z" fill="{c}" fill-opacity=".85"/><rect x="8" y="8" width="4" height="4" fill="{c}"/>'],
    'ribbon' => [24, '<rect y="2" width="24" height="8" fill="{c}"/><path d="M8 2 L13 10 H16 L11 2 Z" fill="#ffffff" fill-opacity=".35"/>', '<rect x="2" y="2" width="10" height="8" fill="{c}"/><rect x="2" y="2" width="8" height="10" fill="{c}"/>'],
];
const CADRE_STYLES = ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none', 'hidden',
    'longdash', 'dashdot', 'dashdotdot', 'dots', 'stitch', 'wave', 'zigzag', 'saw', 'crenel', 'double2', 'triple', 'scallop', 'diamonds', 'hatch', 'rope', 'pearls', 'chain', 'greek', 'corners', 'photo', 'stamp', 'pencil',
    'english', 'longdashdot', 'dwave', 'dotbar', 'chevrons', 'sqdots', 'cord', 'stars', 'hearts', 'flowers', 'crossstitch', 'ivy', 'laurel', 'wheat', 'artdeco', 'baroque', 'guilloche', 'postage', 'film', 'torn', 'ribbon'];
/** ✏️ Mes traits : 'perso:<id>' renvoie à un trait à soi (réglage « genealogie-cadres-traits » : [{id, nom, svg, tranche}]) */
const CADRE_PERSO_RX = '/^perso:[a-z0-9]{1,24}$/';
const CADRE_TRAIT_MAX = 8192;
const CADRE_TRAITS_MAX = 40;
const CADRE_SP_MAX = 80;
const CADRE_SIDES = ['t' => 'top', 'r' => 'right', 'b' => 'bottom', 'l' => 'left'];
/** les nombres d'une ombre : clé => [min, max, valeur si absente] */
const CADRE_SH_NUM = ['x' => [-40, 40, 0], 'y' => [-40, 40, 0], 'b' => [0, 60, 0], 's' => [-20, 40, 0]];
const CADRE_PALETTE = ['encre', 'bleu', 'gris', 'bordeaux', 'or', 'sapin', 'rose', 'bleuclair', 'rouge', 'orange', 'jaune', 'vert', 'sepia', 'brun', 'parchemin', 'blanc'];

function cadre_int(mixed $v, int $lo, int $hi): ?int
{
    if (is_int($v)) { return $v >= $lo && $v <= $hi ? $v : null; }
    if (is_string($v) && preg_match('/^-?\d{1,3}$/', $v)) { $n = (int) $v; return $n >= $lo && $n <= $hi ? $n : null; }
    if (is_float($v) && is_finite($v) && floor($v) === $v && abs($v) < 1000) { return cadre_int((int) $v, $lo, $hi); }
    return null;
}

/** Une épaisseur de trait : de 0,5 en 0,5 px (« 1.5 » ou « 1,5 » accepté) ; null si hors bornes ou pas un demi. */
function cadre_half(mixed $v, int $lo, int $hi): int|float|null
{
    if (is_string($v) && preg_match('/^-?\d{1,3}(?:[.,]\d{1,2})?$/', $v)) { $v = (float) str_replace(',', '.', $v); }
    if (is_int($v)) { return $v >= $lo && $v <= $hi ? $v : null; }
    if (!is_float($v) || !is_finite($v) || round($v * 2) !== $v * 2 || $v < $lo || $v > $hi) { return null; }
    return floor($v) === $v ? (int) $v : $v;
}

function cadre_color(mixed $v): string
{
    if (!is_string($v)) { return ''; }
    $s = strtolower(trim($v));
    if (in_array($s, CADRE_PALETTE, true) || preg_match('/^#[0-9a-f]{6}$/', $s)) { return $s; }
    if (preg_match('/^#([0-9a-f])([0-9a-f])([0-9a-f])$/', $s, $m)) { return '#' . $m[1] . $m[1] . $m[2] . $m[2] . $m[3] . $m[3]; }
    return '';
}

/** Un côté à part (['w' => 0..8, 's' => style, 'c' => couleur]) ; null si rien de valable. */
function cadre_clean_side(mixed $v): ?array
{
    if (!is_array($v)) { return null; }
    $o = [];
    if (($w = cadre_half($v['w'] ?? null, 0, 8)) !== null) { $o['w'] = $w; }
    if (in_array($v['s'] ?? null, CADRE_CSS_STYLES, true)) { $o['s'] = $v['s']; } // (un côté à part : les traits de CSS seulement)
    if (($c = cadre_color($v['c'] ?? null)) !== '') { $o['c'] = $c; }
    return $o ?: null;
}

/** Une ombre : tout est borné ; une valeur fausse = l'ombre entière est refusée (comme ext.cadres.clean). */
function cadre_clean_shadow(mixed $v): ?array
{
    if (!is_array($v) || array_is_list($v) && $v) { return null; }
    $o = [];
    foreach (CADRE_SH_NUM as $k => [$lo, $hi, $d]) {
        if (!array_key_exists($k, $v) || $v[$k] === null) { $o[$k] = $d; continue; }
        if (($n = cadre_int($v[$k], $lo, $hi)) === null) { return null; }
        $o[$k] = $n;
    }
    if (!array_key_exists('c', $v) || $v['c'] === null) { $o['c'] = 'encre'; } elseif (($c = cadre_color($v['c'])) !== '') { $o['c'] = $c; } else { return null; }
    if (!array_key_exists('o', $v) || $v['o'] === null) { $o['o'] = 100; } elseif (($n = cadre_int($v['o'], 0, 100)) !== null) { $o['o'] = $n; } else { return null; }
    $i = $v['i'] ?? null;
    if ($i === true || $i === 1 || $i === '1') { $o['i'] = true; } elseif (!($i === null || $i === false || $i === 0 || $i === '0' || $i === '')) { return null; }
    return $o;
}

/** Le style validé ; [] = comme avant. */
function cadre_clean(mixed $s): array
{
    if (!is_array($s)) { return []; }
    $out = [];
    if (($bw = cadre_half($s['bw'] ?? null, 0, 8)) !== null) { $out['bw'] = $bw; }
    if (($bc = cadre_color($s['bc'] ?? null)) !== '') { $out['bc'] = $bc; }
    if (($br = cadre_int($s['br'] ?? null, 0, 24)) !== null) { $out['br'] = $br; }
    foreach (['bs' => CADRE_STYLES, 'shadow' => ['on', 'off'], 'head' => ['plain', 'color']] as $k => $allowed) {
        if (in_array($s[$k] ?? null, $allowed, true)) { $out[$k] = $s[$k]; }
    }
    if (is_string($s['bs'] ?? null) && preg_match(CADRE_PERSO_RX, $s['bs'])) { $out['bs'] = $s['bs']; } // un trait à soi (✏️ Mes traits)
    if (is_array($s['sides'] ?? null)) {
        $sd = [];
        foreach (array_keys(CADRE_SIDES) as $k) { if (($c = cadre_clean_side($s['sides'][$k] ?? null)) !== null) { $sd[$k] = $c; } }
        if ($sd) { $out['sides'] = $sd; }
    }
    if (is_array($s['rc'] ?? null) && array_is_list($s['rc']) && count($s['rc']) === 4) {
        $rc = array_map(static fn($v) => cadre_int($v, 0, 24), $s['rc']);
        if (!in_array(null, $rc, true)) { $out['rc'] = $rc; }
    }
    if (is_array($s['sh'] ?? null) && array_is_list($s['sh']) && $s['sh']) {
        $sh = array_values(array_filter(array_map('cadre_clean_shadow', array_slice($s['sh'], 0, 3))));
        if ($sh) { $out['sh'] = $sh; unset($out['shadow']); }
    }
    foreach (['pd', 'mg'] as $k) {
        if (($n = cadre_int($s[$k] ?? null, 0, CADRE_SP_MAX)) !== null) { $out[$k] = $n; }
        $a = $s[$k . 'c'] ?? null;
        if (is_array($a) && array_is_list($a) && count($a) === 4) {
            $a = array_map(static fn($v) => cadre_int($v, 0, CADRE_SP_MAX), $a);
            if (!in_array(null, $a, true)) { $out[$k . 'c'] = $a; unset($out[$k]); }
        }
    }
    return $out;
}

/** Le style commun (« tous les blocs ») puis celui du bloc (comme ext.cadres.merge) : l'ombre et les coins du bloc remplacent ceux d'en commun. */
function cadre_merge(mixed $base, mixed $own): array
{
    $b = cadre_clean($base); $o = cadre_clean($own);
    if (isset($o['shadow']) || isset($o['sh'])) { unset($b['shadow'], $b['sh']); }
    if (isset($o['br']) || isset($o['rc'])) { unset($b['br'], $b['rc']); }
    if (isset($o['pd']) || isset($o['pdc'])) { unset($b['pd'], $b['pdc']); }
    if (isset($o['mg']) || isset($o['mgc'])) { unset($b['mg'], $b['mgc']); }
    return cadre_clean(array_merge($b, $o));
}

/** Une table de styles par clé (['cover' => style, …]) : clés permises seulement, styles vides retirés. */
function cadre_clean_map(mixed $m, array $keys): array
{
    $out = [];
    if (!is_array($m)) { return $out; }
    foreach ($m as $k => $s) {
        if (!in_array((string) $k, $keys, true)) { continue; }
        $c = cadre_clean($s);
        if ($c) { $out[(string) $k] = $c; }
    }
    return $out;
}

/** Une table {clé: style} dont les clés sont libres mais simples (blocs d'une page de profil, d'artiste…) : styles vides retirés. */
function cadre_clean_any(mixed $m): array
{
    $out = [];
    if (!is_array($m)) { return $out; }
    foreach (array_slice($m, 0, 400, true) as $k => $s) {
        if (!preg_match('/^[A-Za-z0-9_:.\-]{1,80}$/', (string) $k)) { continue; }
        $c = cadre_clean($s);
        if ($c) { $out[(string) $k] = $c; }
    }
    return $out;
}

/** Le style écrit dans un attribut (« bw:5;bc:rouge;br:12 », Mon site web : data-cadre d'un bloc) ↔ le style validé.
 *  Court et sûr, comme ext.cadres.toAttr : « st:3,dashed,rouge » (un côté), « rc:4,8,4,8 » (les coins),
 *  « sh:4,4,0,0,bleu,28/0,0,8,2,#ff0000,50,i » (les ombres : x, y, flou, étendue, couleur, opacité, i = intérieure). */
function cadre_from_attr(string $v): array
{
    $o = [];
    foreach (explode(';', mb_substr($v, 0, 400)) as $d) {
        $i = strpos($d, ':');
        if ($i > 0) { $o[trim(substr($d, 0, $i))] = trim(substr($d, $i + 1)); }
    }
    $opt = static fn(?string $x) => ($x === null || $x === '') ? null : $x;
    foreach (array_keys(CADRE_SIDES) as $k) {
        $raw = $o['s' . $k] ?? null; unset($o['s' . $k]);
        if (!is_string($raw)) { continue; }
        $p = explode(',', $raw, 3);
        $o['sides'][$k] = ['w' => $opt($p[0] ?? null), 's' => $opt($p[1] ?? null), 'c' => $opt($p[2] ?? null)];
    }
    if (is_string($o['rc'] ?? null)) { $o['rc'] = explode(',', $o['rc']); }
    foreach (['pd', 'mg'] as $k) { if (is_string($o[$k] ?? null) && str_contains($o[$k], ',')) { $o[$k . 'c'] = explode(',', $o[$k]); unset($o[$k]); } }
    if (is_string($o['sh'] ?? null)) {
        $o['sh'] = array_map(static function (string $p) {
            $a = explode(',', $p);
            if (count($a) < 6 || count($a) > 7) { return null; }
            return ['x' => $a[0], 'y' => $a[1], 'b' => $a[2], 's' => $a[3], 'c' => $a[4], 'o' => $a[5], 'i' => count($a) === 7 ? ($a[6] === 'i' ? true : 'x') : null];
        }, explode('/', $o['sh']));
    }
    return cadre_clean($o);
}
function cadre_to_attr(array $s): string
{
    $s = cadre_clean($s); $out = [];
    foreach (['bw', 'bc', 'br', 'bs', 'shadow', 'head'] as $k) { if (array_key_exists($k, $s)) { $out[] = $k . ':' . $s[$k]; } }
    foreach (array_keys(CADRE_SIDES) as $k) {
        if ($d = $s['sides'][$k] ?? null) { $out[] = 's' . $k . ':' . ($d['w'] ?? '') . ',' . ($d['s'] ?? '') . ',' . ($d['c'] ?? ''); }
    }
    if (isset($s['rc'])) { $out[] = 'rc:' . implode(',', $s['rc']); }
    if (isset($s['sh'])) {
        $out[] = 'sh:' . implode('/', array_map(static fn($h) => implode(',', [$h['x'], $h['y'], $h['b'], $h['s'], $h['c'], $h['o']]) . (!empty($h['i']) ? ',i' : ''), $s['sh']));
    }
    foreach (['pd', 'mg'] as $k) {
        if (isset($s[$k . 'c'])) { $out[] = $k . ':' . implode(',', $s[$k . 'c']); } elseif (array_key_exists($k, $s)) { $out[] = $k . ':' . $s[$k]; }
    }
    return implode(';', $out);
}

/** Le CSS simple d'un style (comme ext.cadres.inline) : pour une page publiée, sans la feuille de l'app. */
const CADRE_FLAT = ['encre' => '#080808', 'bleu' => '#0066cc', 'gris' => '#6d6d6d', 'bordeaux' => '#7a2a2a', 'or' => '#a88a4a', 'sapin' => '#2f6b3a', 'rose' => '#d9488f', 'bleuclair' => '#3c78d8',
    'rouge' => '#d0182f', 'orange' => '#e9a23b', 'jaune' => '#e1a500', 'vert' => '#1aa34a', 'sepia' => '#c9a25a', 'brun' => '#5b3a29', 'parchemin' => '#e8dcc4', 'blanc' => '#ffffff'];
/** La couleur pour une page sans la feuille de l'app (#rrggbb) */
function cadre_flat(string $c): string
{
    return CADRE_FLAT[$c] ?? $c;
}

/** box-shadow d'une liste d'ombres validée, couleurs en rgba (comme ext.cadres.shadowCss(sh, true)) */
function cadre_shadow_css(array $sh): string
{
    $out = [];
    foreach ($sh as $h) {
        $hex = cadre_flat((string) $h['c']);
        $a = rtrim(rtrim(number_format(((int) $h['o']) / 100, 2, '.', ''), '0'), '.');
        $rgba = sprintf('rgba(%d,%d,%d,%s)', hexdec(substr($hex, 1, 2)), hexdec(substr($hex, 3, 2)), hexdec(substr($hex, 5, 2)), $a === '' ? '0' : $a);
        $out[] = (!empty($h['i']) ? 'inset ' : '') . $h['x'] . 'px ' . $h['y'] . 'px ' . $h['b'] . 'px ' . $h['s'] . 'px ' . $rgba;
    }
    return implode(', ', $out);
}

/** Le dessin d'un trait dessiné (SVG), comme drawnSvg() de heritage-cadres.js ; $col : #rrggbb */
function cadre_drawn_svg(string $key, string $col): string
{
    if (!isset(CADRE_DRAWN[$key]) || !preg_match('/^#[0-9a-f]{6}$/', $col)) { return ''; }
    [$p, $motif, $corner] = CADRE_DRAWN[$key];
    $sz = 24 + $p; $h = $sz / 2; $put = static fn(string $x) => str_replace('{c}', $col, $x);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' . $sz . '" height="' . $sz . '" viewBox="0 0 ' . $sz . ' ' . $sz . '"><defs><g id="e"><svg x="12" y="0" width="' . $p . '" height="12" overflow="hidden">' . $put($motif) . '</svg>' . $put($corner) . '</g></defs>'
        . '<use href="#e"/><use href="#e" transform="rotate(90 ' . $h . ' ' . $h . ')"/><use href="#e" transform="rotate(180 ' . $h . ' ' . $h . ')"/><use href="#e" transform="rotate(270 ' . $h . ' ' . $h . ')"/></svg>';
}
/** border-image d'un trait dessiné (comme drawnCss de heritage-cadres.js : encodeURIComponent) */
function cadre_drawn_css(string $key, string $col): string
{
    $svg = cadre_drawn_svg($key, $col);
    if ($svg === '') { return ''; }
    $enc = strtr(rawurlencode($svg), ['%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')']);
    return "url('data:image/svg+xml," . $enc . "') 12 round";
}

/* ═════ ✏️ Mes traits : le SVG d'un trait à soi assaini par une liste blanche (comme cleanSvg de heritage-cadres.js) ═════
 * éléments svg, g, path, rect, circle, ellipse, line, polyline, polygon ; attributs de forme et fill / stroke (couleur simple ou currentColor) ;
 * ni script, ni on…, ni href, ni url(…), ni foreignObject, ni style ; 8 Ko au plus. Tout est réécrit de zéro ; '' = refusé. */
const CADRE_SVG_EL = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
function cadre_svg_attr_ok(string $k, string $v): bool
{
    static $rx = null;
    if ($rx === null) {
        $col = '/^(?:none|currentColor|transparent|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})$/';
        $rx = ['viewBox' => '/^-?[\d.]{1,8}(?:[\s,]+-?[\d.]{1,8}){3}$/', 'd' => '/^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+-]{1,4000}$/', 'points' => '/^[\d\s.,eE+-]{1,4000}$/',
            'transform' => '/^(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\s*\(\s*-?[\d.]{1,10}(?:\s*[,\s]\s*-?[\d.]{1,10}){0,5}\s*\)\s*,?)+\s*$/',
            'fill' => $col, 'stroke' => $col, 'stroke-linecap' => '/^(?:butt|round|square)$/', 'stroke-linejoin' => '/^(?:miter|round|bevel)$/', 'fill-rule' => '/^(?:nonzero|evenodd)$/',
            'clip-rule' => '/^(?:nonzero|evenodd)$/', 'stroke-dasharray' => '/^(?:none|[\d.]{1,8}(?:[\s,]+[\d.]{1,8}){0,11})$/', 'overflow' => '/^(?:hidden|visible)$/'];
        foreach (['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-miterlimit', 'stroke-dashoffset'] as $n) {
            $rx[$n] = '/^-?(?:\d{1,6}(?:\.\d{1,4})?|\.\d{1,4})$/';
        }
    }
    return isset($rx[$k]) && preg_match($rx[$k], $v) === 1;
}
function cadre_trait_svg_clean(mixed $src): string
{
    if (!is_string($src) || strlen($src) > CADRE_TRAIT_MAX * 2) { return ''; }
    $s = preg_replace(['/<\?[\s\S]*?\?>/', '/<!--[\s\S]*?-->/'], '', $src) ?? '';
    if (str_contains($s, '<!') || str_contains($s, '<?')) { return ''; }
    if (!preg_match_all('~<(/?)([A-Za-z][A-Za-z0-9:_.-]*)((?:\s+[^\s=<>/"\']+\s*=\s*(?:"[^"<>]*"|\'[^\'<>]*\'))*)\s*(/?)>|([^<]+)|(<)~', $s, $ms, PREG_SET_ORDER | PREG_UNMATCHED_AS_NULL)) { return ''; }
    $out = []; $stack = []; $skip = 0; $roots = 0; $n = 0;
    foreach ($ms as $m) {
        if (isset($m[6])) { return ''; }
        if (isset($m[5])) { continue; } // le texte : jeté
        $name = (string) $m[2]; $self = ($m[4] ?? '') === '/';
        if (($m[1] ?? '') === '/') {
            $top = array_pop($stack);
            if ($top === null || $top[0] !== $name) { return ''; }
            if ($top[1]) { $out[] = '</' . $name . '>'; } else { $skip--; }
            continue;
        }
        if (++$n > 400 || count($stack) > 16) { return ''; }
        if (!$stack && ($roots++ || $name !== 'svg')) { return ''; }
        $keep = !$skip && in_array($name, CADRE_SVG_EL, true);
        if ($keep) {
            $at = [];
            preg_match_all('~\s+([^\s=<>/"\']+)\s*=\s*(?:"([^"<>]*)"|\'([^\'<>]*)\')~', (string) $m[3], $as, PREG_SET_ORDER | PREG_UNMATCHED_AS_NULL);
            foreach ($as as $a) {
                $k = (string) $a[1]; $v = trim((string) ($a[2] ?? $a[3] ?? ''));
                if (array_key_exists($k, $at) || !cadre_svg_attr_ok($k, $v)) { continue; }
                $at[$k] = $v;
            }
            $attrs = static fn(array $list) => implode('', array_map(static fn($k, $v) => ' ' . $k . '="' . $v . '"', array_keys($list), $list));
            if (!$stack) { // la tuile : sa taille (viewBox, sinon largeur × hauteur), de 4 à 400
                $vb = isset($at['viewBox']) ? preg_split('/[\s,]+/', $at['viewBox']) : null;
                if ($vb !== null) { foreach ($vb as $x) { if (!is_numeric($x)) { return ''; } } $vb = array_map('floatval', $vb); }
                if ($vb === null && isset($at['width'], $at['height'])) { $vb = [0, 0, (float) $at['width'], (float) $at['height']]; }
                if ($vb === null || count($vb) !== 4 || $vb[2] < 4 || $vb[3] < 4 || $vb[2] > 400 || $vb[3] > 400) { return ''; }
                $num = static fn(float $x) => rtrim(rtrim(number_format($x, 4, '.', ''), '0'), '.') ?: '0';
                $vbs = array_map($num, $vb);
                $out[] = '<svg xmlns="http://www.w3.org/2000/svg" width="' . $vbs[2] . '" height="' . $vbs[3] . '" viewBox="' . implode(' ', $vbs) . '"'
                    . $attrs(array_diff_key($at, array_flip(['viewBox', 'width', 'height', 'x', 'y']))) . ($self ? '/' : '') . '>';
            } else {
                $out[] = '<' . $name . $attrs($at) . ($self ? '/' : '') . '>';
            }
        }
        if (!$self) { $stack[] = [$name, $keep]; if (!$keep) { $skip++; } }
    }
    if ($stack || !$roots) { return ''; }
    $r = implode('', $out);
    return strlen($r) > CADRE_TRAIT_MAX ? '' : $r;
}
/** Un trait à soi validé (['id', 'nom', 'svg', 'tranche']) ; null si refusé (comme cleanTrait de heritage-cadres.js). */
function cadre_trait_clean(mixed $t): ?array
{
    if (!is_array($t) || !is_string($t['id'] ?? null) || !preg_match('/^[a-z0-9]{1,24}$/', $t['id'])) { return null; }
    $svg = cadre_trait_svg_clean($t['svg'] ?? null);
    if ($svg === '' || !preg_match('/^<svg [^>]*?width="([\d.]+)" height="([\d.]+)"/', $svg, $m)) { return null; }
    $min = min((float) $m[1], (float) $m[2]); $hi = (int) floor($min / 2);
    $tr = $t['tranche'] ?? null;
    $tr = is_int($tr) ? $tr : (is_string($tr) && preg_match('/^\d{1,3}$/', $tr) ? (int) $tr : (int) round($min / 3));
    $tr = max(1, min($hi, $tr));
    $nom = trim(mb_substr(trim((string) preg_replace('/[\x00-\x1f\x7f<>]/u', '', is_scalar($t['nom'] ?? null) ? (string) $t['nom'] : '')), 0, 60));
    return ['id' => $t['id'], 'nom' => $nom !== '' ? $nom : 'Mon trait', 'svg' => $svg, 'tranche' => $tr];
}
/** La liste des traits à soi validée (40 au plus, sans doublon). */
function cadre_traits_clean(mixed $list): array
{
    $out = []; $ids = [];
    foreach (array_slice(is_array($list) && array_is_list($list) ? $list : [], 0, CADRE_TRAITS_MAX) as $t) {
        if (($c = cadre_trait_clean($t)) !== null && !isset($ids[$c['id']])) { $ids[$c['id']] = true; $out[] = $c; }
    }
    return $out;
}
/** Un trait à soi connu ici : ceux du défaut du site (« genealogie-cadres-traits ») ou ceux posés par cadre_traits_set(). */
function cadre_traits_set(?array $list): void { $GLOBALS['cadre_traits_known'] = $list === null ? null : cadre_traits_clean($list); }
function cadre_trait_find(string $bs): ?array
{
    $id = preg_replace('/^perso:/', '', $bs);
    if (!isset($GLOBALS['cadre_traits_known'])) {
        $list = [];
        if (function_exists('site_defaults_read')) {
            try { $raw = site_defaults_read()['settings']['genealogie-cadres-traits'] ?? null; if (is_string($raw)) { $list = cadre_traits_clean(json_decode($raw, true)); } } catch (Throwable $e) { $list = []; }
        }
        $GLOBALS['cadre_traits_known'] = $list;
    }
    foreach ($GLOBALS['cadre_traits_known'] as $t) { if ($t['id'] === $id) { return $t; } }
    return null;
}
/** border-image d'un trait à soi, de la couleur $col (currentColor remplacé ; comme traitCss de heritage-cadres.js) */
function cadre_trait_css(array $t, string $col): string
{
    $svg = str_replace('currentColor', $col, (string) $t['svg']);
    $enc = strtr(rawurlencode($svg), ['%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')']);
    return "url('data:image/svg+xml," . $enc . "') " . (int) $t['tranche'] . ' round';
}

function cadre_inline(mixed $style, bool $important = false): string
{
    $s = cadre_clean($style); $out = []; $imp = $important ? ' !important' : '';
    if (array_key_exists('bw', $s) || isset($s['bc']) || isset($s['bs'])) {
        $c = isset($s['bc']) ? cadre_flat($s['bc']) : '#080808';
        $out[] = 'border:' . ($s['bw'] ?? 2) . 'px ' . (isset($s['bs']) && !str_starts_with($s['bs'], 'perso:') ? $s['bs'] : 'solid') . ' ' . $c . $imp;
    }
    foreach (CADRE_SIDES as $k => $side) {
        if (!($d = $s['sides'][$k] ?? null)) { continue; }
        $c = $d['c'] ?? ($s['bc'] ?? null);
        $out[] = 'border-' . $side . ':' . ($d['w'] ?? ($s['bw'] ?? 2)) . 'px ' . ($d['s'] ?? ($s['bs'] ?? 'solid')) . ' ' . ($c ? cadre_flat($c) : '#080808') . $imp;
    }
    if (isset($s['rc'])) { $out[] = 'border-radius:' . implode(' ', array_map(static fn($v) => $v . 'px', $s['rc'])) . $imp; }
    elseif (array_key_exists('br', $s)) { $out[] = 'border-radius:' . $s['br'] . 'px' . $imp; }
    if (isset($s['sh'])) { $out[] = 'box-shadow:' . cadre_shadow_css($s['sh']) . $imp; }
    if (($s['shadow'] ?? '') === 'off') { $out[] = 'box-shadow:none' . $imp; }
    if (($s['shadow'] ?? '') === 'on') { $out[] = 'box-shadow:4px 4px 0 rgba(5,93,255,.28)' . $imp; }
    if (isset($s['bs']) && isset(CADRE_DRAWN[$s['bs']])) {
        $c = isset($s['bc']) ? cadre_flat($s['bc']) : '#080808';
        $out[0] = 'border:' . ($s['bw'] ?? 6) . 'px solid ' . $c . $imp;
        $out[] = 'border-image:' . cadre_drawn_css($s['bs'], $c) . $imp;
        if ($s['bs'] === 'photo' && !isset($s['sh']) && !isset($s['shadow'])) { $out[] = 'box-shadow:0 2px 10px rgba(0,0,0,.35)' . $imp; }
    } elseif (isset($s['bs']) && str_starts_with($s['bs'], 'perso:')) { // un trait à soi : connu du défaut du site, sinon un trait plein
        $c = isset($s['bc']) ? cadre_flat($s['bc']) : '#080808';
        $out[0] = 'border:' . ($s['bw'] ?? 6) . 'px solid ' . $c . $imp;
        if (($t = cadre_trait_find($s['bs'])) !== null) { $out[] = 'border-image:' . cadre_trait_css($t, $c) . $imp; }
    }
    foreach (['pd' => 'padding', 'mg' => 'margin'] as $k => $prop) {
        if (isset($s[$k . 'c'])) { $out[] = $prop . ':' . implode(' ', array_map(static fn($v) => $v . 'px', $s[$k . 'c'])) . $imp; }
        elseif (array_key_exists($k, $s)) { $out[] = $prop . ':' . $s[$k] . 'px' . $imp; }
    }
    return implode(';', $out);
}

/**
 * 🖼 « Tous les cadres » (Réglages → Apparence, heritage-cadres-pages.js) : les cadres gardés avec les fiches et les enquêtes,
 * en lecture seule — [['kind' => 'fiche'|'enquete', 'id', 'title', 'items' => [['key', 'name', 'style']]]].
 * En mode consultation (ou appareil invité) : les titres des enquêtes (souvent un nom de personne) ne sont pas donnés.
 */
function cadres_overview(PDO $pdo): array
{
    $ro = function_exists('kiosk_state') && !empty(kiosk_state()['on']);
    $out = [];
    try {
        foreach ($pdo->query('SELECT id, title, data_json FROM topic_sheets ORDER BY title COLLATE NOCASE, id')->fetchAll() as $r) {
            $d = json_decode((string) $r['data_json'], true) ?: [];
            if (!empty($d['template'])) { continue; }
            $items = [];
            if ($c = cadre_clean($d['cadre'] ?? null)) { $items[] = ['key' => '__all', 'name' => 'Tous les blocs', 'style' => $c]; }
            foreach (array_values(is_array($d['blocks'] ?? null) ? $d['blocks'] : []) as $i => $b) {
                if (is_array($b) && ($c = cadre_clean($b['cadre'] ?? null))) { $items[] = ['key' => (string) $i, 'name' => mb_substr((string) ($b['title'] ?? ''), 0, 60) ?: ('Bloc ' . ($i + 1)), 'style' => $c]; }
            }
            if ($items) { $out[] = ['kind' => 'fiche', 'id' => (int) $r['id'], 'title' => (string) $r['title'], 'items' => $items]; }
        }
    } catch (Throwable $e) { /* pas encore de fiches */ }
    try {
        $rows = $pdo->query("SELECT x.investigation_id AS id, x.perso, i.title FROM investigation_extras x JOIN investigations i ON i.id = x.investigation_id WHERE x.perso <> ''")->fetchAll();
        foreach ($rows as $r) {
            $p = function_exists('enqp_perso_decode') ? enqp_perso_decode((string) $r['perso']) : (json_decode((string) $r['perso'], true) ?: []);
            $map = cadre_clean_any(is_array($p) ? ($p['cadres'] ?? null) : null);
            if (!$map) { continue; }
            $items = [];
            foreach ($map as $k => $st) { $items[] = ['key' => (string) $k, 'name' => $k === '__all' ? 'Tous les blocs' : (string) $k, 'style' => $st]; }
            $out[] = ['kind' => 'enquete', 'id' => (int) $r['id'], 'title' => $ro ? ('Enquête n° ' . (int) $r['id']) : (string) $r['title'], 'items' => $items];
        }
    } catch (Throwable $e) { /* pas encore d'enquête à la carte */ }
    return $out;
}
