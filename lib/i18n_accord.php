<?php
declare(strict_types=1);
/**
 * 🇫🇷 L'accord en français quand un nombre vaut 1 : « {n} personnes sont prêtes » → « 1 personne est prête » ; « les {n} fiches » →
 * « la fiche » ; « {n} photo(s) » → « 1 photo », « 3 photos ». La même règle que dans le navigateur (assets/js/app-i18n.js, frAgree),
 * avec les mêmes listes : lib/i18n_accord_mots.php, écrit par « node scripts/i18n-accord-php.js » (tests/test-accord-un.js compare
 * les deux sur tous les textes de l'app). Chargé seulement quand un nombre vaut 1, ou devant un « (s) » (i18n_fr_agree, lib/i18n.php).
 */

const FR_SP = '[ \x{00a0}\x{202f}]';
const FR_PARENS = '/\((s|x|es|aux)\)/u';

/** @return array<string,array<string,mixed>> */
function fr_lists(): array
{
    static $l = null;
    if ($l === null) {
        $l = [];
        foreach (require __DIR__ . '/i18n_accord_mots.php' as $k => $v) {
            if ($k === 'fin') { $l['fin'] = $v; continue; }
            if ($k === 'irr' || $k === 'verbe') { foreach (explode(' ', $v) as $x) { [$a, $b] = explode(':', $x, 2); $l[$k][$a] = $b; } continue; }
            $l[$k] = array_fill_keys(explode(' ', $v), true);
        }
    }
    return $l;
}

/** le singulier d'un mot au pluriel ; null si ce n'en est pas un */
function fr_one(string $w): ?string
{
    $l = fr_lists();
    if (isset($l['outil'][$w])) { return null; }
    if (isset($l['irr'][$w])) { return $l['irr'][$w]; }
    if (isset($l['fixe'][$w])) { return $w; }
    $c = mb_strtolower(mb_substr($w, 0, 1)) . mb_substr($w, 1);
    if ($c !== $w) { if (isset($l['fixe'][$c])) { return $w; } if (isset($l['outil'][$c])) { return null; } }
    if (preg_match('/-(ils|elles|nous|vous|les|tes)$/u', $w)) { return null; }
    if (preg_match('/^((?:d|l|qu|n|s)[’\'])(.+)$/u', $w, $e)) { $r = fr_one($e[2]); return $r === null ? null : $e[1] . $r; }
    if (preg_match('/eaux$/u', $w)) { return substr($w, 0, -1); }
    if (preg_match('/[^eoi]aux$/u', $w)) { return substr($w, 0, -2) . 'l'; }
    return mb_strlen($w) > 2 && preg_match('/[^s]s$/u', $w) ? substr($w, 0, -1) : null;
}

/** « tiennent » → « tient », « n’ont » → « n’a », « seraient » → « serait » ; null si ce n'est pas un verbe au pluriel */
function fr_verb(string $w): ?string
{
    $l = fr_lists();
    if (isset($l['verbe'][$w])) { return $l['verbe'][$w]; }
    if (preg_match('/^((?:n|s|l|d|qu|m|t|y)[’\'])(.+)$/u', $w, $m)) { $v = fr_verb($m[2]); return $v === null ? null : $m[1] . $v; }
    if (preg_match('/aient$/u', $w)) { return substr($w, 0, -5) . 'ait'; }
    if (preg_match('/[eidvru]ront$/u', $w) && $w !== 'affront') { return substr($w, 0, -3) . 'a'; }
    if (preg_match('/èrent$/u', $w)) { return (string) preg_replace('/èrent$/u', 'a', $w); }
    if (preg_match('/[^a]issent$/u', $w)) { return isset($l['isser'][$w]) ? substr($w, 0, -2) : substr($w, 0, -5) . 't'; }
    if (preg_match('/[tv]ient$|^(re|con|pres|)sent$/u', $w)) { return null; }
    return isset($l['ment'][$w]) || (preg_match('/[^m]ent$/u', $w) && mb_strlen($w) > 4 && !isset($l['pasverbe'][$w])) ? substr($w, 0, -2) : null;
}

/** « 1 photo » déjà écrit dans la valeur */
function fr_bare(mixed $v): mixed
{
    return is_string($v) ? preg_replace('/^<(b|strong|em|i|span)>([^<]*)<\/\1>$/', '$2', $v) : $v;
}

function fr_written(mixed $v): bool
{
    $v = fr_bare($v);
    return is_string($v) && preg_match('/^(?:1|une?)' . FR_SP . '\p{L}[^\d,;:.()]*$/u', $v) === 1 && !preg_match('/ (et|ou) /u', $v);
}

function fr_num(mixed $v): ?float
{
    if (is_int($v) || is_float($v)) { return (float) $v; }
    if (!is_string($v)) { return null; }
    if (fr_written($v)) { return 1.0; }
    $v = (string) preg_replace('/^(\d+(?:[ \x{00a0}\x{202f}]\d{3})*)[ \x{00a0}\x{202f}]\p{L}[^\d,;:.()]*$/u', '$1', fr_bare($v)); // « 3 photos » déjà écrit : 3
    $x = str_replace(',', '.', (string) preg_replace('/[\s\x{00a0}\x{202f}]/u', '', $v));
    return is_numeric($x) ? (float) $x : null;
}

/** un mot (ou {x}, ou un nombre) à partir de l'octet $i ; v : précédé d'une virgule ; q : ce qui y est collé (« (s) », « {s} ») */
function fr_read(string $s, int $i): ?array
{
    if (!preg_match('/\G(,?[ \x{00a0}\x{202f}])(\{[a-z_][a-z0-9_]*\}|\d+(?:[ \x{00a0}\x{202f}]\d{3})*|\p{L}[\p{L}’\'-]*)((?:\{[a-z]{1,2}\}|\([a-z]{1,3}\))*)/iu', $s, $m, 0, $i)) { return null; }
    return ['v' => $m[1][0] === ',', 'sp' => $m[1], 'w' => $m[2], 'q' => $m[3], 'end' => $i + strlen($m[0])];
}

/** ce qui suit le nombre (à partir de l'octet $p), accordé au singulier : [txt, fin, genre] ; null si rien ne change */
function fr_after(string $s, int $p, string $before): ?array
{
    $l = fr_lists();
    $sep = '[ \x{00a0}]$';
    $is = static fn (string $re, string $x): bool => preg_match($re, $x) === 1;
    $one = static fn (?array $u): ?string => $u !== null && !preg_match('/^[\d{]/', $u['w']) ? (fr_one($u['w']) ?? (preg_match('/^\((s|x|es)\)/', $u['q']) ? $u['w'] : null)) : null;
    $tail = static fn (array $u): string => (string) preg_replace(FR_PARENS, '', $u['q']);
    $adj = static fn (array $u): ?string => $u['v'] ? ($is('/(és|ées|ies|ues)$/u', $u['w']) && !isset($l['outil'][$u['w']]) && !$is('/^(années|journées|idées|musées)$/u', $u['w']) ? fr_one($u['w']) : null) : $one($u); // après une virgule, un participe seulement (« 1 fiche seule, reliée à personne »)
    $inner = $is('/(^|[\s(«])(de|à|sur|dans|en|par|pour|avec|sans|après|avant|depuis|pendant|entre|vers|chez|contre|dès|sous|au|aux|que|qu’à|jusqu’à)' . $sep . '/iu', $before); // « à moins de {r} km … sont » : pas le sujet
    $joined = $is('/(^|\s)(et|ou)' . $sep . '/iu', $before) && !$is('/(^|[,;:.!?][ \x{00a0}])(et|ou)' . $sep . '/iu', $before); // « {a} photos et {b} vidéos sont » : le verbe reste au pluriel
    $listed = $is('/\{\w+\} [\p{L}’\'-]+(?:s|x|\(s\)|\{s\})(?: [^,;:.!?()]{0,40})?, $/u', $before);
    $t = fr_read($s, $p);
    if ($t === null || $t['v']) { return null; }
    $txt = ''; $fin = $p; $change = false; $genre = null; $noun = false;
    $put = static function (string $w, array $u, ?string $q = null) use (&$txt, &$fin, &$change): void { $q ??= $u['q']; $txt .= $u['sp'] . $w . $q; $fin = $u['end']; if ($w !== $u['w'] || $q !== $u['q']) { $change = true; } };
    if ($one($t) !== null || $t['q'] !== '') {
        for ($g = 0; $g < 2; $g++) {
            $n = fr_read($s, $t['end']);
            if (!$is('/^(autres|premiers|premières|derniers|dernières|nouveaux|nouvelles|anciens|anciennes|petits|petites|grands|grandes|bons|bonnes|prochains|prochaines|vieux|vieilles|beaux|belles|longues|longs|vrais|vraies|jeunes|mêmes|principaux|principales|différents|différentes|fausses|faux|seuls|seules|courts|courtes|gros|grosses)$/u', $t['w']) || $n === null || $n['v'] || $one($n) === null) { break; }
            $genre = $is('/es$/u', $t['w']) && !$is('/^(autres|jeunes|mêmes)$/u', $t['w']) ? 'f' : $genre;
            $o = (string) $one($t); if ($is('/^(nouveau|beau|vieux)$/u', $o) && $is('/^[aeiouyàâéèêëîïôûœ]|^h(?!ameau|éros)/iu', $n['w'])) { $o = ['nouveau' => 'nouvel', 'beau' => 'bel', 'vieux' => 'vieil'][$o]; }
            $put($o, $t, $tail($t)); $t = $n;
        }
        $w = $one($t) ?? $t['w'];
        if (isset($l['unite'][$t['w']])) { $genre = 'u'; }
        elseif ($genre === null) { $genre = isset($l['fem'][$w]) || ($is('/(ée|tion|sion)$/u', $w) && $w !== 'musée') || $is('/^(première|dernière|suivante)$/u', $w) ? 'f' : (isset($l['masc'][$w]) || $is('/(é|ier|ien|ant|eur)$/u', $w) ? 'm' : null); }
        $put($w, $t, $tail($t)); $noun = true;
        for ($g = 0; $g < 4; $g++) { // « {n} mots et formules » : le nombre compte les deux → « 1 mot ou formule »
            $k = fr_read($s, $fin); $pile = [];
            while ($k !== null && $k['v'] && $one($k) !== null && !$adj($k)) { $pile[] = $k; $k = fr_read($s, $k['end']); }
            if ($k === null || $k['v'] || !$is('/^(et|ou)$/u', $k['w'])) { break; }
            $n = fr_read($s, $k['end']);
            if ($n === null || $n['v'] || $one($n) === null || $is('/(és|ées|ies|ues|autres)$/u', $n['w'])) { break; }
            foreach ($pile as $x) { $put((string) $one($x), $x, $tail($x)); }
            $put('ou', $k); $put((string) $one($n), $n, $tail($n)); $genre = 'x';
        }
    } elseif ($is('/^[\d{]/', $t['w']) || $joined || $inner || ($is('/[^\s]s[ \x{00a0}]$/u', $before) && preg_match('/([^\s\x{00a0}]+)[\s\x{00a0}]$/u', $before, $b) && fr_one($b[1]) !== null)
        || !(fr_verb($t['w']) !== null || $is('/^(ne|se|en|y|qui|le|s’y|s’en|n’y|n’en)$/u', $t['w']) || isset($l['prep'][$t['w']]))) { return null; } // sinon le nombre est lui-même le sujet : « {n} sont prêts »
    $first = !$noun; $noVerb = $inner || $joined || ($listed && $noun);
    for ($i = 0; $i < 16; $i++) {
        $t = $first ? $t : fr_read($s, $fin); $first = false;
        if ($t === null || $is('/^[\d{]/', $t['w'])) { break; }
        $v = fr_verb($t['w']);
        if ($v !== null) { if ($t['v'] || $noVerb) { break; } $put($v, $t); continue; }
        if ($is('/^(tous|toutes)$/u', $t['w'])) { $n = fr_read($s, $t['end']); if ($n === null || !$is('/^(seuls|seules)$/u', $n['w'])) { break; } $put($t['w'] === 'tous' ? 'tout' : 'toute', $t); continue; }
        if (isset($l['passe'][$t['w']]) || $is('/ment$/u', $t['w'])) { if ($t['v']) { break; } $put($t['w'], $t); continue; }
        $a = $is('/^d[’\'].+/u', $t['w']) ? null : $adj($t); // « 1 million d’habitants » : après « d’ » comme après « de », le mot reste au pluriel
        if ($a !== null) { $put($a, $t, $tail($t)); continue; }
        if ($t['v']) { break; }
        $n = fr_read($s, $t['end']); $nv = $n !== null && !$n['v'] ? fr_verb($n['w']) : null;
        if ($is('/^(ne|se|qui|en|me|le|la|lui|leur|s’y|s’en|n’y|n’en)$/u', $t['w'])) {
            if ($noVerb) { break; }
            if ($is('/^(ne|se)$/u', $t['w']) && $nv !== null && $is('/^[aeéiouh]/u', $nv)) { $txt .= $t['sp'] . $t['w'][0] . '’' . $nv; $fin = $n['end']; $change = true; continue; } // « ne sont » → « n’est »
            if ($nv !== null || ($n !== null && !$n['v'] && $is('/^(ne|se|en|y|lui|leur)$/u', $n['w']))) { $put($t['w'], $t); continue; }
            if ($t['w'] !== 'en') { break; }
        }
        if ($is('/^(et|ou)$/u', $t['w'])) {
            if ($n !== null && !$n['v'] && (($adj($n) !== null && !$is('/^\p{Lu}/u', $n['w'])) || (!$noVerb && ($nv !== null || $is('/^(ne|se|en|y)$/u', $n['w']))))) { $put($t['w'], $t); continue; }
            break;
        }
        if ($noVerb || !(isset($l['prep'][$t['w']]) || $is('/^d[’\'].+/u', $t['w']))) { break; }
        // un complément (« de ta famille », « sur {t} (5 %) ») : passé seulement si le verbe ou un participe suit
        $f = $t['end']; $ok = false; $many = false; $last = $t['w']; $shut = false; $pile = [[$t['sp'] . $t['w'] . $t['q'], $t['end']]];
        for ($j = 0; $j < 10; $j++) {
            if (preg_match('/\G \([^()]{1,30}\)/u', $s, $par, 0, $f)) { $f += strlen($par[0]); $pile[] = [$par[0], $f]; }
            $u = fr_read($s, $f);
            if ($u === null || $u['v']) { break; }
            $z = fr_read($s, $u['end']); $zv = $z !== null ? fr_verb($z['w']) : null;
            if (fr_verb($u['w']) !== null || $is('/^(ne|se|y)$/u', $u['w']) || ($u['w'] === 'en' && $zv !== null)) { $ok = true; break; }
            if ($u['w'] === 'qui') { $ok = !$many && $z !== null && ($zv !== null || $is('/^(ne|se)$/u', $z['w'])); break; }
            if ($is('/^(et|ou)$/u', $u['w'])) {
                if ($z !== null && ($zv !== null || $is('/^(ne|se)$/u', $z['w']))) { $ok = true; break; }
                if ($z === null || !(isset($l['prep'][$z['w']]) || $is('/^d[’\']/u', $z['w']) || $is('/(és|ées|ies|ues|elles|els)$/u', $z['w']))) { break; }
            }
            if ($j && !$many && $u['w'] !== 'invités' && $is('/(és|ées|ies|ues)$/u', $u['w']) && $one($u) !== null && !isset($l['prep'][$last]) && !$is('/^(l[ea]|les|des|ta|ton|tes|sa|son|ses|ma|mon|mes|ce|cette|ces|un|une)$/u', $last)) { $ok = true; break; }
            $last = $u['w'];
            if ($is('/^(que|dont|où|qu’.*)$/u', $u['w'])) { break; }
            if ($one($u) !== null || $is('/^(des|les|tes|ses|mes|leurs|aux|ces)$/u', $u['w'])) { $many = true; }
            $pile[] = [$u['sp'] . $u['w'] . $tail($u), $u['end']];
            if ($tail($u) !== $u['q']) { $shut = true; }
            $f = $u['end'];
        }
        if (!$ok) { break; }
        if ($shut) { $change = true; }
        foreach ($pile as $x) { $txt .= $x[0]; $fin = $x[1]; }
    }
    if ($genre !== null && $genre !== 'x') { $n = fr_read($s, $fin); if ($n !== null && $is('/^(et|ou|les|dont)$/u', $n['w'])) { $genre = 'x'; } }
    return $change ? ['txt' => $txt, 'fin' => $fin, 'genre' => $genre === 'f' || $genre === 'm' ? $genre : null] : null;
}

/** « les {n} photos » → « la photo » (le nombre s'en va) ; null : ne rien toucher (« les 1,5 km », « les {n} graphiques et widgets ») */
function fr_with(string $before, array $r, bool $exact): ?string
{
    static $det = ['les' => ['le', 'la', 'l’'], 'ces' => ['ce', 'cette', 'cet'], 'mes' => ['mon', 'ma', 'mon'], 'tes' => ['ton', 'ta', 'ton'], 'ses' => ['son', 'sa', 'son'], 'nos' => ['notre', 'notre', 'notre'], 'vos' => ['votre', 'votre', 'votre'], 'leurs' => ['leur', 'leur', 'leur']];
    if (!preg_match('/(^|[^\p{L}’\'-])(les|ces|mes|tes|ses|nos|vos|leurs|des|aux)[ \x{00a0}]\{[a-z_][a-z0-9_]*\}$/iu', $before, $m, PREG_OFFSET_CAPTURE)) { return $before . $r['txt']; }
    $low = strtolower($m[2][0]); $d = $det[$low] ?? null; $at = (int) $m[0][1];
    if ($d === null || !$exact || $r['genre'] === null || preg_match('/(seuls|seules|tous|toutes|moins|plus) $/iu', substr($before, 0, $at + strlen($m[1][0])))) { return null; }
    $w = (string) preg_replace('/^[ \x{00a0}\x{202f}]+/u', '', $r['txt']);
    if (preg_match('/^(affiché|attendu|choisi|coché|conseillé|gardé|proposé|retenu|sélectionné|trouvé)e?(?!\p{L})/u', $w)) { $w = ($r['genre'] === 'f' ? 'seule ' : 'seul ') . $w; } // « les {n} cochés » tout court : « le seul coché »
    $vowel = preg_match('/^[aeiouyàâéèêëîïôûœh]/iu', $w) && !preg_match('/^(hameau|huit|onz|hé?ros|y)/iu', $w);
    $u = $vowel ? ($low === 'ces' && $r['genre'] === 'f' ? 'cette' : $d[2]) : ($r['genre'] === 'f' ? $d[1] : $d[0]);
    if (ctype_upper($m[2][0][0])) { $u = ucfirst($u); }
    return substr($before, 0, $at) . $m[1][0] . $u . (str_ends_with($u, '’') ? '' : ' ') . $w;
}

function fr_agree(string $s, array $vars): string
{
    $out = ''; $i = 0; $from = 0; $seen = false;
    while (preg_match('/\{([a-z_][a-z0-9_]*)\}(?:<\/(?:b|strong|span|em|i)>)?(?=[ \x{00a0}\x{202f}])/iu', $s, $m, PREG_OFFSET_CAPTURE, $from)) {
        $at = (int) $m[0][1]; $k = $m[1][0]; $p = $at + strlen($m[0][0]); $from = $p;
        if (!array_key_exists($k, $vars)) { continue; }
        $n = fr_num($vars[$k]); $head = substr($s, 0, $at);
        if ($n === null || abs($n) < 1 || abs($n) >= 2 || preg_match('/[\p{L}\d.,’\'\/_-]$/u', $head)) { continue; } // 1 seulement (« 0 fiches » reste comme l’app l’écrit)
        $seen = true; $r = fr_after($s, $p, $head);
        if ($r === null) { continue; }
        $d = fr_with(substr($s, $i, $p - $i), $r, $n === 1.0 && !fr_written($vars[$k]));
        if ($d === null) { continue; }
        $out .= $d; $i = $from = $r['fin'];
    }
    if ($seen) {
        $out .= substr($s, $i);
        foreach (fr_lists()['fin'] as [$a, $b]) { $x = strpos($out, $a); if ($x !== false) { $out = substr_replace($out, $b, $x, strlen($a)); } }
    } else { $out = $s; }
    if (!preg_match(FR_PARENS, $out)) { return $out; } // « {n} photo(s) rangée(s) » → « 3 photos rangées », « 0 photo rangée »
    return (string) preg_replace_callback('/(\{([a-z_][a-z0-9_]*)\}(?:<\/(?:b|strong|span|em|i)>)?)((?:,?[ \x{00a0}\x{202f}][^{};·.:!?—()\n]*|\((?:s|x|e|es|aux)\)(?:-\p{L}+)?|:(?=[ \x{00a0}][\p{L} ]{2,24}\(s\))|(?<= sur )\{[a-z_][a-z0-9_]*\}(?=[ \x{00a0}](?:mort|morte|\p{L}+(?:é|ée))\(s\)))+)/iu', static function (array $m) use ($vars): string {
        $n = array_key_exists($m[2], $vars) ? fr_num($vars[$m[2]]) : null;
        if ($n === null) { return $m[0]; }
        return $m[1] . (abs($n) < 2 ? preg_replace(FR_PARENS, '', $m[3]) : preg_replace(FR_PARENS, '$1', strtr($m[3], ['al(aux)' => 'aux', 'nouvel(s)' => 'nouveaux', 'œil(s)' => 'yeux'])));
    }, $out);
}
