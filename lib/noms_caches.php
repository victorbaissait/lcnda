<?php
declare(strict_types=1);
/**
 * ✂️ Le nom d'une personne cachée (vivante, confidentielle), écrit à la main dans un texte — biographie, légende, note, page du site,
 * actualité — : le trouver, le retirer. Une seule façon de faire pour le 🌐 site, 📤 le partage, 👪 le site familial, les
 * présentations, le journal d'une période, les colis et les annonces.
 *  - Les écritures d'un nom (noms_caches) : prénoms et nom dans les deux sens, avec ou sans l'autre prénom et la particule, un seul des
 *    prénoms, chaque « autre nom » de la fiche, et pour une femme le nom de famille de son conjoint. Jamais le nom que porte aussi
 *    une personne montrée (un ancêtre homonyme).
 *  - La comparaison (noms_re) ignore les capitales, les accents (« HELENE » = « Hélène »), le trait d'union, l'apostrophe, la virgule de
 *    « DURAND, Zoé », et ce qu'une page met entre deux mots : espace insécable, entité (« D&apos;ARC »), balise
 *    (« Zoé <b>DURAND</b> »), qui reste à sa place.
 * Un prénom seul (« Zoé est née ») ne se reconnaît pas : c'est à celui qui écrit de le retirer.
 */

/** minuscules, sans accents ni ponctuation, un espace entre les mots et aux deux bouts (les entités HTML sont lues) */
function noms_plier(string $s): string
{
    if (!function_exists('ascii_fold')) { require_once __DIR__ . '/text.php'; }
    if (str_contains($s, '&')) { $s = html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }
    if (!mb_check_encoding($s, 'UTF-8')) { $s = mb_convert_encoding($s, 'UTF-8', 'UTF-8'); }
    return ' ' . trim((string) preg_replace('/[^\p{L}]+/u', ' ', mb_strtolower((string) preg_replace('/\p{Mn}+/u', '', ascii_fold($s)), 'UTF-8'))) . ' ';
}

/** Toutes les écritures du nom d'une fiche ($p : first_name, middle_name, last_name, prefix, gender ; $lasts : ses autres noms de famille) */
function noms_ecritures(array $p, array $firsts = [], array $lasts = []): array
{
    $t = static fn($v): string => trim((string) preg_replace('/\s+/u', ' ', (string) $v));
    $first = $t($p['first_name'] ?? ''); $middle = $t($p['middle_name'] ?? '');
    $f = array_merge([trim($first . ' ' . $middle), $first], $firsts);
    foreach (preg_split('/\s+/u', trim($first . ' ' . $middle), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $one) { if (mb_strlen($one) >= 3) { $f[] = $one; } }
    if (function_exists('usual_first_name')) { $f[] = $t(usual_first_name($first, $middle)); }
    $l = array_merge([$t($p['last_name'] ?? '')], array_map($t, $lasts));
    $pre = $t($p['prefix'] ?? '');
    $out = [];
    foreach (array_unique($l) as $last) {
        if ($last === '') { continue; }
        foreach (array_unique(array_map($t, $f)) as $given) {
            if ($given === '') { continue; }
            foreach ($pre !== '' ? [$last, "$pre $last"] : [$last] as $ln) { $out["$given $ln"] = true; $out["$ln $given"] = true; }
        }
    }
    return array_map('strval', array_keys($out));
}

/**
 * Les noms à retirer des textes : toutes les écritures du nom des fiches $hidden (id => peu importe quoi), sauf celles d'une fiche
 * montrée ($shown : id => …, ou null : toutes les autres). Les plus longs d'abord. Lu dans main.* : les vues qui cachent ces fiches
 * (lib/visibilite.php) leur ôtent justement leur nom.
 */
function noms_caches(PDO $pdo, array $hidden, ?array $shown = null): array
{
    if (!$hidden) { return []; }
    $rows = []; $first = []; $last = [];
    foreach ($pdo->query('SELECT id, first_name, middle_name, last_name, prefix, gender FROM main.persons') as $p) { $rows[(int) $p['id']] = $p; }
    try {
        foreach ($pdo->query('SELECT person_id, first_name, middle_name, last_name, prefix FROM main.name_variants') as $v) {
            $id = (int) $v['person_id'];
            if (trim((string) $v['first_name']) !== '') { $first[$id][] = trim($v['first_name'] . ' ' . $v['middle_name']); $first[$id][] = (string) $v['first_name']; }
            if (trim((string) $v['last_name']) !== '') { $last[$id][] = (string) $v['last_name']; if (trim((string) $v['prefix']) !== '') { $last[$id][] = $v['prefix'] . ' ' . $v['last_name']; } }
        }
    } catch (Throwable $_) {} // une base sans « autres noms »
    foreach ($pdo->query('SELECT partner1_id, partner2_id FROM main.families WHERE partner1_id IS NOT NULL AND partner2_id IS NOT NULL') as $f) {
        foreach ([[(int) $f['partner1_id'], (int) $f['partner2_id']], [(int) $f['partner2_id'], (int) $f['partner1_id']]] as [$a, $b]) {
            if (isset($rows[$a], $rows[$b]) && ($rows[$a]['gender'] ?? '') !== 'male') { $last[$a][] = (string) $rows[$b]['last_name']; } // le nom de femme mariée
        }
    }
    $out = [];
    foreach ($hidden as $id => $_) {
        if (!isset($rows[$id])) { continue; }
        foreach (noms_ecritures($rows[$id], $first[$id] ?? [], $last[$id] ?? []) as $n) { if (mb_strlen($n) >= 5) { $out[$n] = noms_plier($n); } }
    }
    $wanted = array_fill_keys($out, true);
    foreach ($rows as $id => $p) { // une personne montrée porte ce nom : il reste
        if (isset($hidden[$id]) || ($shown !== null && !isset($shown[$id]))) { continue; }
        foreach (noms_ecritures($p, $first[$id] ?? [], $last[$id] ?? []) as $n) { unset($wanted[noms_plier($n)]); }
    }
    $names = [];
    foreach ($out as $n => $key) { if (isset($wanted[$key])) { $names[$key] ??= (string) $n; } } // « Hélène DURAND » et « Helene Durand » : une fois
    $names = array_values($names);
    usort($names, static fn($a, $b) => mb_strlen($b) <=> mb_strlen($a));
    return $names;
}

/** lettre sans accent => ses formes accentuées (« e » => « éèêë… ») ; « oe » => « œ », « ss » => « ß »… */
function noms_lettres(): array
{
    static $map = null;
    if ($map !== null) { return $map; }
    $map = [];
    foreach ([[0xC0, 0x24F], [0x1E00, 0x1EFF]] as [$a, $b]) {
        for ($c = $a; $c <= $b; $c++) {
            $ch = mb_chr($c, 'UTF-8'); if ($ch === false || !preg_match('/^\p{L}$/u', $ch)) { continue; }
            $k = strtolower(ascii_fold($ch));
            if ($k !== '' && preg_match('/^[a-z]{1,2}$/', $k)) { $map[$k] = ($map[$k] ?? '') . $ch; }
        }
    }
    return $map;
}

/** L'expression qui trouve ce nom dans un texte ou une page (voir en tête). */
function noms_re(string $name): string
{
    static $memo = [];
    if (isset($memo[$name])) { return $memo[$name]; }
    $map = noms_lettres();
    $words = [];
    foreach (explode(' ', trim(noms_plier($name))) as $w) {
        $re = ''; $chars = mb_str_split($w); $n = count($chars);
        for ($i = 0; $i < $n; $i++) {
            $c = $chars[$i]; $two = $c . ($chars[$i + 1] ?? '');
            if ($i + 1 < $n && isset($map[$two])) { $re .= '(?:' . noms_lettre_re($c, $map) . noms_lettre_re($chars[$i + 1], $map) . '|[' . $map[$two] . ']|&(?:' . $two . 'lig|szlig);)'; $i++; continue; }
            $re .= noms_lettre_re($c, $map);
        }
        $words[] = $re;
    }
    $sep = '(?:[\s\x{A0}\x{AD}\x{2000}-\x{2015}\x{2018}\x{2019}\x{202F}\x{2060}\'`´ʼ,\-]|\.(?=\p{L})|&(?:nbsp|shy|apos|[lr]squo|n?dash|\#0*(?:39|45|160|173|8209|8217)|\#x0*(?:27|2d|a0|ad|2011|2019));|<[^<>]{0,300}>){1,12}';
    return $memo[$name] = '/(?<![\p{L}\p{Mn}])' . implode($sep, $words) . '(?![\p{L}\p{Mn}])/iu';
}
function noms_lettre_re(string $c, array $map): string
{
    if (!preg_match('/^[a-z]$/', $c)) { return preg_quote($c, '/') . '\p{Mn}*'; }
    $acc = $map[$c] ?? '';
    return '(?:[' . $c . $acc . ']\p{Mn}*' . ($acc !== '' ? '|&' . $c . '(?:acute|grave|circ|uml|cedil|tilde|ring|caron|macr|slash);' : '') . ')';
}

/** Ceux de $names qui ont tous leurs mots dans ce texte (un tri rapide : la plupart des textes n'en ont aucun) */
function noms_presents(string $text, array $names): array
{
    if ($text === '' || !$names) { return []; }
    static $index = []; // liste => [mot le plus long => [[n° du nom, ses mots]…]]
    $k = count($names) . ':' . md5(implode("\n", $names));
    if (!isset($index[$k])) {
        if (count($index) > 3) { $index = []; }
        $index[$k] = [];
        foreach ($names as $i => $n) {
            $w = array_values(array_filter(explode(' ', trim(noms_plier((string) $n))), static fn($x) => $x !== ''));
            if (!$w) { continue; }
            $long = $w; usort($long, static fn($a, $b) => strlen($b) <=> strlen($a));
            $index[$k][$long[0]][] = [$i, $w];
        }
    }
    $words = array_fill_keys(explode(' ', noms_plier($text)), true);
    $hit = [];
    foreach (count($words) < count($index[$k]) ? array_intersect_key($index[$k], $words) : array_filter($index[$k], static fn($w) => isset($words[$w]), ARRAY_FILTER_USE_KEY) as $list) {
        foreach ($list as [$i, $w]) { foreach ($w as $x) { if (!isset($words[$x])) { continue 2; } } $hit[$i] = $names[$i]; }
    }
    ksort($hit); // l'ordre de la liste : les plus longs d'abord
    return array_values($hit);
}

/** Le texte sans ces noms : chacun devient $mark ; une balise qui coupait le nom reste. $n : combien de fois. */
function noms_retirer(string $text, array $names, string $mark, ?int &$n = null): string
{
    $n = (int) $n;
    foreach (noms_presents($text, $names) as $name) {
        $out = preg_replace_callback(noms_re($name), static function ($m) use ($mark, &$n) {
            $n++;
            return $mark . (preg_match_all('/<[^<>]*>/', $m[0], $tags) ? implode('', $tags[0]) : '');
        }, $text);
        if (is_string($out)) { $text = $out; }
    }
    return $text;
}

/** Le premier de ces noms trouvé dans le texte, ou null */
function noms_trouver(string $text, array $names): ?string
{
    foreach (noms_presents($text, $names) as $name) { if (preg_match(noms_re($name), $text)) { return $name; } }
    return null;
}
