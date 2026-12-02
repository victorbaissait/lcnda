<?php
declare(strict_types=1);

/**
 * 🖌 Cadres d'un bloc, d'un widget ou d'une section (assets/js/heritage-cadres.js) : les mêmes règles que ext.cadres.clean().
 * Un style = ['bw' => 0..8, 'bc' => nom de la palette ou #rrggbb, 'br' => 0..24, 'bs' => solid|dashed|dotted,
 * 'shadow' => on|off, 'head' => plain|color] ; ce qui n'est pas prévu est jeté (jamais de texte CSS gardé tel quel).
 * Utilisé par lib/topic_sheets.php (blocs, intertitres et fiche entière), lib/family_booklets.php (parties du livret),
 * lib/art_engine.php (pages de profils et d’artiste), lib/website.php (blocs de Mon site web, publié compris) et lib/rapports_traitements.php.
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

/** Le style écrit dans un attribut (« bw:5;bc:rouge;br:12 », Mon site web : data-cadre d'un bloc) ↔ le style validé. */
function cadre_from_attr(string $v): array
{
    $o = [];
    foreach (explode(';', mb_substr($v, 0, 200)) as $d) {
        $i = strpos($d, ':');
        if ($i > 0) { $o[trim(substr($d, 0, $i))] = trim(substr($d, $i + 1)); }
    }
    return cadre_clean($o);
}
function cadre_to_attr(array $s): string
{
    $s = cadre_clean($s); $out = [];
    foreach (['bw', 'bc', 'br', 'bs', 'shadow', 'head'] as $k) { if (array_key_exists($k, $s)) { $out[] = $k . ':' . $s[$k]; } }
    return implode(';', $out);
}

/** Le CSS simple d'un style (comme ext.cadres.inline) : pour une page publiée, sans la feuille de l'app. */
const CADRE_FLAT = ['encre' => '#080808', 'bleu' => '#0066cc', 'gris' => '#6d6d6d', 'bordeaux' => '#7a2a2a', 'or' => '#a88a4a', 'sapin' => '#2f6b3a', 'rose' => '#d9488f', 'bleuclair' => '#3c78d8',
    'rouge' => '#d0182f', 'orange' => '#e9a23b', 'jaune' => '#e1a500', 'vert' => '#1aa34a', 'sepia' => '#c9a25a', 'brun' => '#5b3a29', 'parchemin' => '#e8dcc4', 'blanc' => '#ffffff'];
function cadre_inline(mixed $style, bool $important = false): string
{
    $s = cadre_clean($style); $out = []; $imp = $important ? ' !important' : '';
    if (array_key_exists('bw', $s) || isset($s['bc']) || isset($s['bs'])) {
        $c = isset($s['bc']) ? (CADRE_FLAT[$s['bc']] ?? $s['bc']) : '#080808';
        $out[] = 'border:' . ($s['bw'] ?? 2) . 'px ' . ($s['bs'] ?? 'solid') . ' ' . $c . $imp;
    }
    if (array_key_exists('br', $s)) { $out[] = 'border-radius:' . $s['br'] . 'px' . $imp; }
    if (($s['shadow'] ?? '') === 'off') { $out[] = 'box-shadow:none' . $imp; }
    if (($s['shadow'] ?? '') === 'on') { $out[] = 'box-shadow:4px 4px 0 rgba(5,93,255,.28)' . $imp; }
    return implode(';', $out);
}
