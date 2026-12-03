<?php
declare(strict_types=1);

/* 🧩 Fond des pages → ✏️ Mes fonds (assets/js/app-fond.js) : la clé de réglage « genealogie-fonds-perso ».
 * JSON [{id, nom, svg, r: {sc, rot, dec, op}}]. Chaque SVG est refait à partir d'une liste blanche (même règle que cleanSvg
 * côté JS) : svg, g, path, rect, circle, ellipse, line, polyline, polygon, linearGradient / radialGradient / stop internes ;
 * ni texte, ni script, ni style, ni événement on*, ni href, ni url() vers l'extérieur, ni foreignObject ; 16 Ko au plus.
 * Essai : tests/test-fonds-plus.js. */

const FONDS_PERSO_MAX = 40;
const FONDS_PERSO_SVG_MAX = 16384;
const FONDS_PERSO_OP_MAX = 0.25;

function fonds_perso_attr_ok(string $k, string $v): bool
{
    $n = '/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i';
    $o1 = '/^(0?\.\d+|0|1|1\.0*)$/';
    $tr = '/^(\s*(matrix|translate|scale|rotate|skewX|skewY)\(\s*[-\d.eE]+(\s*[,\s]\s*[-\d.eE]+){0,5}\s*\)\s*)+$/';
    $col = '/^(none|currentColor|#[0-9a-f]{3}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*){2,3}\))$/i';
    if (strlen($v) > 4000) { return false; }
    switch ($k) {
        case 'x': case 'y': case 'width': case 'height': case 'cx': case 'cy': case 'r': case 'rx': case 'ry':
        case 'x1': case 'y1': case 'x2': case 'y2': case 'fx': case 'fy': case 'stroke-width':
            return (bool) preg_match($n, $v);
        case 'offset': return (bool) preg_match('/^(\d+\.?\d*|\.\d+)%?$/', $v);
        case 'points': return (bool) preg_match('/^[-\d.,\seE]+$/', $v);
        case 'd': return (bool) preg_match('/^[MmLlHhVvCcSsQqTtAaZz\d.,\seE-]+$/', $v);
        case 'transform': case 'gradientTransform': return (bool) preg_match($tr, $v);
        case 'fill': case 'stroke': return (bool) (preg_match($col, $v) || preg_match('/^url\(#[A-Za-z][\w-]{0,30}\)$/', $v));
        case 'stop-color': return (bool) preg_match($col, $v);
        case 'stroke-linecap': return (bool) preg_match('/^(butt|round|square)$/', $v);
        case 'stroke-linejoin': return (bool) preg_match('/^(miter|round|bevel)$/', $v);
        case 'stroke-dasharray': return (bool) preg_match('/^[\d.,\s]+$/', $v);
        case 'opacity': case 'fill-opacity': case 'stroke-opacity': case 'stop-opacity': return (bool) preg_match($o1, $v);
        case 'fill-rule': return (bool) preg_match('/^(nonzero|evenodd)$/', $v);
        case 'id': return (bool) preg_match('/^[A-Za-z][\w-]{0,30}$/', $v);
        case 'gradientUnits': return (bool) preg_match('/^(userSpaceOnUse|objectBoundingBox)$/', $v);
        case 'spreadMethod': return (bool) preg_match('/^(pad|reflect|repeat)$/', $v);
    }
    return false;
}

/** Un SVG refait à partir de la liste blanche ; '' si refusé. */
function fonds_perso_clean_svg(mixed $src): string
{
    $src = is_string($src) ? $src : '';
    if ($src === '' || strlen($src) > FONDS_PERSO_SVG_MAX) { return ''; }
    $el = ['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop'];
    $grad = ['linearGradient', 'radialGradient'];
    $tag = '/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[\s\S]*?\?>|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[^\s=\/>]+(?:\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>"\']+))?)*)\s*(\/?)>/';
    $att = '/([^\s=\/>]+)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>"\']+)))?/';
    if (!preg_match_all($tag, $src, $all, PREG_SET_ORDER)) { return ''; }
    $out = ''; $root = false; $skip = 0; $stack = [];
    foreach ($all as $m) {
        if (empty($m[2])) { continue; }
        $close = ($m[1] ?? '') === '/'; $name = $m[2]; $self = ($m[4] ?? '') === '/';
        if ($skip) { if ($close) { $skip--; } elseif (!$self) { $skip++; } continue; }
        if ($close) {
            if ($stack && end($stack) === $name) { array_pop($stack); $out .= '</' . $name . '>'; if ($name === 'svg') { break; } }
            continue;
        }
        $at = [];
        if (preg_match_all($att, $m[3] ?? '', $as, PREG_SET_ORDER)) {
            foreach ($as as $a) { $k = $a[1]; $v = trim((string) (($a[2] ?? '') !== '' ? $a[2] : (($a[3] ?? '') !== '' ? $a[3] : ($a[4] ?? '')))); if (!array_key_exists($k, $at)) { $at[$k] = $v; } }
        }
        if (!$root) {
            if ($name !== 'svg') { return ''; }
            $vb = preg_split('/[\s,]+/', trim((string) ($at['viewBox'] ?? '')));
            $okVb = count($vb) === 4 && count(array_filter($vb, 'is_numeric')) === 4;
            $w = $okVb ? (float) $vb[2] : (float) ($at['width'] ?? 0); $h = $okVb ? (float) $vb[3] : (float) ($at['height'] ?? 0);
            if (!($w >= 4 && $w <= 400 && $h >= 4 && $h <= 400)) { return ''; }
            $w = round($w, 1); $h = round($h, 1); $root = true;
            $out = '<svg xmlns="http://www.w3.org/2000/svg" width="' . $w . '" height="' . $h . '" viewBox="0 0 ' . $w . ' ' . $h . '">';
            if ($self) { return $out . '</svg>'; }
            $stack[] = 'svg';
            continue;
        }
        $top = end($stack); $inGrad = (bool) array_intersect($stack, $grad);
        if (!in_array($name, $el, true) || (($name === 'stop') !== in_array($top, $grad, true)) || (in_array($name, $grad, true) && $inGrad)) { if (!$self) { $skip = 1; } continue; }
        $attrs = '';
        foreach ($at as $k => $v) { if (fonds_perso_attr_ok((string) $k, $v)) { $attrs .= ' ' . $k . '="' . $v . '"'; } }
        $out .= '<' . $name . $attrs . ($self ? '/' : '') . '>';
        if (!$self) { $stack[] = $name; }
    }
    if (!$root) { return ''; }
    while ($stack) { $out .= '</' . array_pop($stack) . '>'; }
    return strlen($out) > FONDS_PERSO_SVG_MAX ? '' : $out;
}

/** Un fond à moi vérifié ; null si refusé. */
function fonds_perso_clean_one(mixed $o): ?array
{
    if (!is_array($o)) { return null; }
    $id = (string) ($o['id'] ?? ''); $svg = fonds_perso_clean_svg($o['svg'] ?? '');
    if (!preg_match('/^[a-z0-9]{4,24}$/', $id) || $svg === '') { return null; }
    $nom = trim((string) preg_replace('/[<>\x00-\x1f]/u', '', is_string($o['nom'] ?? null) ? $o['nom'] : ''));
    $nom = mb_substr($nom, 0, 60) ?: 'Mon fond';
    $r = is_array($o['r'] ?? null) ? $o['r'] : [];
    $sc = round(((float) ($r['sc'] ?? 1)) * 20) / 20; $op = round((float) ($r['op'] ?? 0.12), 2); $rot = (int) round((float) ($r['rot'] ?? 0));
    return ['id' => $id, 'nom' => $nom, 'svg' => $svg, 'r' => [
        'sc' => $sc >= 0.25 && $sc <= 4 ? $sc : 1,
        'rot' => in_array($rot, [0, 45, 90, 135, 180, 225, 270, 315], true) ? $rot : 0,
        'dec' => !empty($r['dec']),
        'op' => $op >= 0.02 && $op <= FONDS_PERSO_OP_MAX ? $op : 0.12,
    ]];
}

/** La valeur de la clé (texte JSON) → la même, nettoyée ; null si rien n'en reste. */
function fonds_perso_clean_value(string $value): ?string
{
    $list = json_decode($value, true);
    if (!is_array($list) || !array_is_list($list)) { return null; }
    $out = []; $ids = [];
    foreach (array_slice($list, 0, FONDS_PERSO_MAX) as $o) {
        if (($c = fonds_perso_clean_one($o)) !== null && !isset($ids[$c['id']])) { $ids[$c['id']] = true; $out[] = $c; }
    }
    return $out ? (json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: null) : null;
}
