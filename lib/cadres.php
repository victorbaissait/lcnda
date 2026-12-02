<?php
declare(strict_types=1);

/**
 * 🖌 Cadres d'un bloc, d'un widget ou d'une section (assets/js/heritage-cadres.js) : les mêmes règles que ext.cadres.clean().
 * Un style = ['bw' => 0..8, 'bc' => nom de la palette ou #rrggbb, 'br' => 0..24, 'bs' => solid|dashed|dotted,
 * 'shadow' => on|off, 'head' => plain|color] ; ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel).
 * Utilisé par lib/topic_sheets.php (blocs, intertitres et fiche entière) et lib/family_booklets.php (parties du livret).
 */

const CADRE_PALETTE = ['encre', 'bleu', 'gris', 'bordeaux', 'or', 'sapin', 'rose', 'bleuclair', 'rouge', 'orange', 'jaune', 'vert', 'sepia', 'brun', 'parchemin', 'blanc'];

function cadre_int(mixed $v, int $lo, int $hi): ?int
{
    if (is_int($v)) { return $v >= $lo && $v <= $hi ? $v : null; }
    if (is_string($v) && preg_match('/^\d{1,2}$/', $v)) { $n = (int) $v; return $n >= $lo && $n <= $hi ? $n : null; }
    if (is_float($v) && floor($v) === $v) { return cadre_int((int) $v, $lo, $hi); }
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

/** Le style validé ; [] = comme avant. */
function cadre_clean(mixed $s): array
{
    if (!is_array($s)) { return []; }
    $out = [];
    if (($bw = cadre_int($s['bw'] ?? null, 0, 8)) !== null) { $out['bw'] = $bw; }
    if (($bc = cadre_color($s['bc'] ?? null)) !== '') { $out['bc'] = $bc; }
    if (($br = cadre_int($s['br'] ?? null, 0, 24)) !== null) { $out['br'] = $br; }
    foreach (['bs' => ['solid', 'dashed', 'dotted'], 'shadow' => ['on', 'off'], 'head' => ['plain', 'color']] as $k => $allowed) {
        if (in_array($s[$k] ?? null, $allowed, true)) { $out[$k] = $s[$k]; }
    }
    return $out;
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
