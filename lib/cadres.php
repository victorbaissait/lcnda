<?php
declare(strict_types=1);

/**
 * 🖌 Cadres d'un bloc, d'un widget ou d'une section (assets/js/heritage-cadres.js) : les mêmes règles que ext.cadres.clean().
 * Un style = ['bw' => 0..8, 'bc' => nom de la palette ou #rrggbb, 'br' => 0..24, 'bs' => un style de CADRE_STYLES,
 * 'shadow' => on|off, 'head' => plain|color, 'sides' => ['t'|'r'|'b'|'l' => ['w' => 0..8, 's' => style, 'c' => couleur]],
 * 'rc' => [4 coins, 0..24], 'sh' => 1 à 3 ombres ['x' => -40..40, 'y' => -40..40, 'b' => 0..60, 's' => -20..40, 'c' => couleur,
 * 'o' => 0..100, 'i' => true]] ; ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel).
 * Utilisé par lib/topic_sheets.php (blocs, intertitres et fiche entière), lib/family_booklets.php (parties du livret),
 * lib/art_engine.php (pages de profils et d’artiste), lib/website.php (blocs de Mon site web, publié compris) et lib/rapports_traitements.php.
 */

/** tous les styles de trait de CSS (border-style), liste fermée */
const CADRE_STYLES = ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none', 'hidden'];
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
    if (($w = cadre_int($v['w'] ?? null, 0, 8)) !== null) { $o['w'] = $w; }
    if (in_array($v['s'] ?? null, CADRE_STYLES, true)) { $o['s'] = $v['s']; }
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
    if (($bw = cadre_int($s['bw'] ?? null, 0, 8)) !== null) { $out['bw'] = $bw; }
    if (($bc = cadre_color($s['bc'] ?? null)) !== '') { $out['bc'] = $bc; }
    if (($br = cadre_int($s['br'] ?? null, 0, 24)) !== null) { $out['br'] = $br; }
    foreach (['bs' => CADRE_STYLES, 'shadow' => ['on', 'off'], 'head' => ['plain', 'color']] as $k => $allowed) {
        if (in_array($s[$k] ?? null, $allowed, true)) { $out[$k] = $s[$k]; }
    }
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
    return $out;
}

/** Le style commun (« tous les blocs ») puis celui du bloc (comme ext.cadres.merge) : l'ombre et les coins du bloc remplacent ceux d'en commun. */
function cadre_merge(mixed $base, mixed $own): array
{
    $b = cadre_clean($base); $o = cadre_clean($own);
    if (isset($o['shadow']) || isset($o['sh'])) { unset($b['shadow'], $b['sh']); }
    if (isset($o['br']) || isset($o['rc'])) { unset($b['br'], $b['rc']); }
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

function cadre_inline(mixed $style, bool $important = false): string
{
    $s = cadre_clean($style); $out = []; $imp = $important ? ' !important' : '';
    if (array_key_exists('bw', $s) || isset($s['bc']) || isset($s['bs'])) {
        $c = isset($s['bc']) ? cadre_flat($s['bc']) : '#080808';
        $out[] = 'border:' . ($s['bw'] ?? 2) . 'px ' . ($s['bs'] ?? 'solid') . ' ' . $c . $imp;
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
    return implode(';', $out);
}
