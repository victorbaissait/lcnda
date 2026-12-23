<?php
declare(strict_types=1);
// Dernier passage des nettoyages de HTML : les balises relues comme un navigateur les lit, attribut par attribut.
// Sert aux pages de site (lib/website.php), aux documents (lib/textdocs.php) et aux lettres de famille (lib/plus_famille.php).

/** Une valeur d'attribut telle que le navigateur la comprend (références de caractères comprises, avec ou sans « ; »). */
function html_attr_value(string $raw): string
{
    if (!str_contains($raw, '&')) { return $raw; }
    $v = (string) preg_replace_callback('/&#(?:x([0-9a-f]+)|([0-9]+));?/i', static function ($m) {
        $c = $m[1] !== '' ? hexdec($m[1]) : (float) $m[2];
        return $c > 0 && $c <= 0x10FFFF && !($c >= 0xD800 && $c <= 0xDFFF) ? (string) mb_chr((int) $c, 'UTF-8') : "\u{FFFD}";
    }, $raw);
    return html_entity_decode($v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
}

/** $ok(nom en minuscules, valeur comprise par le navigateur) : false = l'attribut est retiré. $tags : les noms de balises refusées (une telle
 *  balise devient du texte). $removed compte les deux. Le reste est rendu tel quel ; seuls les chevrons écrits dans une valeur deviennent
 *  &lt; &gt; (même sens). Rien n'est recollé : une place retirée laisse une espace. */
function html_filter_attributes(string $html, callable $ok, int &$removed = 0, array $tags = []): string
{
    $sp = '[\x09\x0A\x0C\x0D\x20]'; $no = '\x09\x0A\x0C\x0D\x20';
    $attr = "#\\G((?:$sp|/)*+)([^$no/>][^$no/>=]*+)($sp*+=$sp*+(\"[^\"]*+(?:\"|\\z)|'[^']*+(?:'|\\z)|[^$no>\"'][^$no>]*+|\\z))?+#";
    $out = ''; $from = 0; $at = 0;
    while (preg_match("#</?[a-z][^$no/>]*+#i", $html, $m, PREG_OFFSET_CAPTURE, $at)) {
        $tag = strtolower(ltrim($m[0][0], '</'));
        if ($tags && (in_array($tag, $tags, true) || (($c = strrpos($tag, ':')) !== false && in_array(substr($tag, $c + 1), $tags, true)))) {
            $removed++; $out .= substr($html, $from, $m[0][1] - $from) . '&lt;'; $at = $from = $m[0][1] + 1; continue;
        }
        $at = $m[0][1] + strlen($m[0][0]);
        while (preg_match($attr, $html, $a, 0, $at)) {
            $end = $at + strlen($a[0]); $raw = $a[4] ?? '';
            $name = strtolower((string) preg_replace('/[\x00-\x20\x7F]+/', '', $a[2]));
            $val = $raw !== '' && ($raw[0] === '"' || $raw[0] === "'") ? substr($raw, 1, strlen($raw) > 1 && $raw[-1] === $raw[0] ? -1 : null) : $raw;
            if ($name === '' || $name[0] === '=' || !$ok($name, html_attr_value($val))) {
                $removed++; $out .= substr($html, $from, $at - $from) . ' '; $from = $end;
            } elseif (strpbrk($raw, '<>') !== false) {
                $out .= substr($html, $from, $end - strlen($raw) - $from) . strtr($raw, ['<' => '&lt;', '>' => '&gt;']); $from = $end;
            }
            $at = $end;
        }
    }
    return $out . substr($html, $from);
}
